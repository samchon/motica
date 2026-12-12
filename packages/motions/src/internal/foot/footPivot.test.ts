import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPosture,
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
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

interface IFootFrame {
  point: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
}

/**
 * A trained m-average performer stands at the origin facing +Z; the act runs
 * `lead` 0.3 s, `on` 1.2 s and `off` 0.3 s over its standing base, and each
 * pivot turns over `[on, off]`.
 */
let context: IAutoMovieMotionHumanActionContext;
let phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult>["value"]>;
let leg: (posture: IAutoMovieMotionHumanPosture, side: AutoMovieHumanSide) => IFootFrame;
let ball: (goal: IFootFrame, side: AutoMovieHumanSide) => IAutoMovieVector3;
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
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
  leg = (posture, side) => {
    const foot = feet.map(display(posture))[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    return { point: foot.worldPosition, rotation: foot.worldRotation };
  };
  const offsets = {
    left: prepareHumanFootOffset(body, "left", "ball")(),
    right: prepareHumanFootOffset(body, "right", "ball")(),
  };
  ball = (goal, side) =>
    AutoMovieEngineVector3.add(goal.point, AutoMovieEngineQuaternion.rotateVector(goal.rotation, offsets[side]));
});

/** Reads an act of `parts` over the entered base. */
const act = (
  parts: ReturnType<typeof footPivot>[],
): ((time: number) => IAutoMovieMotionHumanPosture) => {
  const read = AutoMovieMotionHumanEvaluator.prepareRead(
    context.body,
    requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: parts.map((part: ReturnType<typeof footPivot>): NonNullable<typeof part.value> => requireMotionValue(part)),
    })),
  );
  return (time) => read(time, [], undefined, context.entry.posture);
};

const pivot = (side: AutoMovieHumanSide, yaw: number): IAutoMovieMotionHumanFoot.IPivot<"lead" | "on" | "off"> => ({
  phases,
  side,
  point: "ball",
  yaw,
  start: "on",
  end: "off",
});

void describe("footPivot", () => {
  test("turns each foot outward about its ball by minimum jerk and holds the turn to the act's end", () => {
    const on: number = phases.time("on");
    const off: number = phases.time("off");
    const base = act([]);
    for (const [side, outward] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      const pivoted = act([footPivot(context, pivot(side, 30))]);
      const start: IFootFrame = leg(base(on), side);
      const entry: number = humanFootHeadingPitch(start.rotation).heading;
      const heading = (time: number): number => humanFootHeadingPitch(leg(pivoted(time), side).rotation).heading;
      // Minimum-jerk progress is one half at the window's middle.
      for (const [time, share] of [
        [(on + off) / 2, 0.5],
        [off, 1],
        [phases.end - (phases.end - off) / 2, 1],
      ] as const)
        assert.ok(Math.abs(heading(time) - (entry + outward * 30 * share)) <= 1e-6, `${side} at ${time} s`);
      assert.ok(AutoMovieEngineVector3.distance(ball(leg(pivoted(off), side), side), ball(start, side)) <= 1e-9, side);
    }
  });

  test("admits a yaw up to the hip's twist and refuses one past it with that range", () => {
    const twist = AutoMovieMotionHumanLimits.of(context).joints.leftUpperLeg!.twist;
    requireMotionValue(footPivot(context, pivot("left", twist.maximum)));
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(
      footPivot(context, pivot("left", twist.maximum + 1e-6)),
    );
    assert.deepEqual([error.kind, error.axis], ["parameter", "yaw"]);
    assert.ok(error.feasible?.kind === "range");
    assert.deepEqual([error.feasible.minimum, error.feasible.maximum], [twist.minimum, twist.maximum]);
  });

  test("raises the heel over the ball with the turn and undoes both by back", () => {
    const on: number = phases.time("on");
    const off: number = phases.time("off");
    const end: number = phases.end;
    const base = act([]);
    for (const [side, outward] of [
      ["left", 1],
      ["right", -1],
    ] as const) {
      const start: IFootFrame = leg(base(on), side);
      const entry = humanFootHeadingPitch(start.rotation);
      const pivoted = act([
        footPivot(context, { ...pivot(side, 30), heel: 20, back: "end" }),
      ]);
      const attitude = (time: number) => humanFootHeadingPitch(leg(pivoted(time), side).rotation);
      // Turned and rocked fully at `off`, the heel up (toes down), then back.
      assert.ok(Math.abs(attitude(off).heading - (entry.heading + outward * 30)) <= 1e-6, `${side} turn`);
      assert.ok(Math.abs(attitude(off).pitch - (entry.pitch - 20)) <= 1e-6, `${side} heel ${attitude(off).pitch}`);
      assert.ok(Math.abs(attitude((off + end) / 2).heading - (entry.heading + outward * 15)) <= 1e-6, `${side} half back`);
      assert.ok(Math.abs(attitude(end).heading - entry.heading) <= 1e-6, `${side} returned`);
      assert.ok(Math.abs(attitude(end).pitch - entry.pitch) <= 1e-6, `${side} flat`);
      for (const time of [(on + off) / 2, off, (off + end) / 2, end])
        assert.ok(
          AutoMovieEngineVector3.distance(ball(leg(pivoted(time), side), side), ball(start, side)) <= 1e-9,
          `${side} ball kept at ${time} s`,
        );
    }
  });

  test("refuses a heel rise past the ankle's plantar flexion or about the heel", () => {
    const flexion = AutoMovieMotionHumanLimits.of(context).joints.leftFoot!.flexion;
    requireMotionValue(footPivot(context, { ...pivot("left", 10), heel: -flexion.minimum }));
    for (const props of [
      { ...pivot("left", 10), heel: -flexion.minimum + 1e-6 },
      { ...pivot("left", 10), point: "heel" as const, heel: 5 },
    ]) {
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(footPivot(context, props));
      assert.deepEqual([error.kind, error.axis], ["parameter", "heel"]);
    }
  });
});
