import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { humanFootHeadingPitch } from "../foot-support/humanFootHeadingPitch";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { footPivot } from "./footPivot";
import { footRock } from "./footRock";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

interface IFootFrame {
  point: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
}

/**
 * A trained m-average performer stands at the origin facing +Z; the act runs
 * `lead` 0.3 s, `on` 1.2 s and `off` 0.3 s over its standing base.
 */
let context: IAutoMovieMotionHumanActionContext;
let phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult>["value"]>;
let base: (time: number) => IAutoMovieMotionHumanPosture;
let left: (posture: IAutoMovieMotionHumanPosture) => IFootFrame;
let socket: (goal: IFootFrame, point: "ball" | "heel") => IAutoMovieVector3;
beforeAll(async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  context = motionActionContext(body, {});
  phases = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "lead", length: 0.3, still: true, event: false },
      { name: "on", length: 1.2, still: true },
      { name: "off", length: 0.3, still: true },
    ],
  }));
  base = act([]);
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const feet = body.poseResolution.prepareBones(["leftFoot"]);
  left = (posture) => {
    const foot = feet.map(display(posture))[AutoMovieEngineBoneIndex.leftFoot]!;
    return { point: foot.worldPosition, rotation: foot.worldRotation };
  };
  const offsets = {
    ball: prepareHumanFootOffset(body, "left", "ball")(),
    heel: prepareHumanFootOffset(body, "left", "heel")(),
  };
  socket = (goal, point) =>
    AutoMovieEngineVector3.add(goal.point, AutoMovieEngineQuaternion.rotateVector(goal.rotation, offsets[point]));
});

/** Reads an act of `parts` over the entered base. */
const act = (parts: IAutoMovieMotionHumanPreparedPart[]): ((time: number) => IAutoMovieMotionHumanPosture) => {
  const read = AutoMovieMotionHumanEvaluator.prepareRead(
    context.body,
    requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts,
    })),
  );
  return (time) => read(time, [], undefined, context.entry.posture);
};

const rock = (point: "ball" | "heel", angle: number): IAutoMovieMotionHumanFoot.IRock<"lead" | "on" | "off"> => ({
  phases,
  side: "left",
  point,
  angle,
  start: "on",
  end: "off",
});

void describe("footRock", () => {
  test("pitches the foot by its angle about the held socket at the peak and lays it flat at the window's ends", () => {
    const on: number = phases.time("on");
    const off: number = phases.time("off");
    for (const [point, angle, sign] of [
      ["ball", 20, -1],
      ["heel", 10, 1],
    ] as const) {
      const rocked: ReturnType<typeof act> = act([requireMotionValue(footRock(context, rock(point, angle)))]);
      const start: IFootFrame = left(base(on));
      const peak: IFootFrame = left(rocked((on + off) / 2));
      assert.ok(AutoMovieEngineVector3.distance(left(rocked(on)).point, start.point) <= 1e-9, point);
      assert.ok(AutoMovieEngineVector3.distance(left(rocked(off)).point, left(base(off)).point) <= 1e-9, point);
      // Degrees through one quaternion round trip: 1e-6 degrees.
      const before = humanFootHeadingPitch(start.rotation);
      const after = humanFootHeadingPitch(peak.rotation);
      assert.ok(Math.abs(after.pitch - (before.pitch + sign * angle)) <= 1e-6, point);
      assert.ok(Math.abs(after.heading - before.heading) <= 1e-6, point);
      assert.ok(AutoMovieEngineVector3.distance(socket(peak, point), socket(start, point)) <= 1e-9, point);
    }
  });

  test("admits an angle up to the ankle's flexion toward the socket and refuses one past it", () => {
    const ankle = AutoMovieMotionHumanLimits.of(context).joints.leftFoot!.flexion;
    for (const [point, room] of [
      ["ball", -ankle.minimum],
      ["heel", ankle.maximum],
    ] as const) {
      requireMotionValue(footRock(context, rock(point, room)));
      const beyond: ReturnType<typeof readMotionFinding> = readMotionFinding(footRock(context, rock(point, room + 1e-6)));
      assert.deepEqual([beyond?.kind, beyond?.axis], ["parameter", "angle"], point);
      assert.ok(beyond?.feasible?.kind === "range");
      assert.equal(beyond.feasible.maximum, room, point);
    }
  });

  test("refuses an until before its peak", () => {
    const disordered: ReturnType<typeof readMotionFinding> = readMotionFinding(
      footRock(context, { ...rock("ball", 10), start: "lead", peak: "off", holdEnd: "on", end: "end" }),
    );
    assert.deepEqual([disordered?.kind, disordered?.axis], ["parameter", "until"]);
  });

  test("replaces a pivot's heading while it rocks about the same ball", () => {
    const gait = { phases, side: "left", point: "ball", start: "start", end: "on" } as const;
    const swing = act([
      requireMotionValue(footPivot(context, { ...gait, yaw: 30 })),
      requireMotionValue(footRock(context, { ...gait, angle: 20, peak: "on", end: "off" })),
    ]);
    const start: IFootFrame = left(base(0));
    const peak: IFootFrame = left(swing(phases.time("on")));
    const before = humanFootHeadingPitch(start.rotation);
    const after = humanFootHeadingPitch(peak.rotation);
    assert.ok(Math.abs(after.heading - before.heading) <= 1e-6);
    assert.ok(Math.abs(after.pitch - (before.pitch - 20)) <= 1e-6);
    assert.ok(AutoMovieEngineVector3.distance(socket(peak, "ball"), socket(start, "ball")) <= 1e-9);
  });
});
