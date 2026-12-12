import { AutoMovieEngineBoneIndex, AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { footPlant } from "./footPlant";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

interface IFootFrame {
  point: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
}

/**
 * A trained m-average performer stands at the origin facing +Z; the act runs
 * `lead` 0.3 s, `on` 1.2 s and `off` 0.3 s over its standing base, and each
 * plant holds over `[on, off]`.
 */
let context: IAutoMovieMotionHumanActionContext;
let phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult>["value"]>;
let base: (time: number) => IAutoMovieMotionHumanPosture;
let leg: (posture: IAutoMovieMotionHumanPosture, side: AutoMovieHumanSide) => IFootFrame;
let sole: (goal: IFootFrame, side: AutoMovieHumanSide) => IAutoMovieVector3;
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
  const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
  leg = (posture, side) => {
    const foot = feet.map(display(posture))[AutoMovieEngineBoneIndex[`${side}Foot`]]!;
    return { point: foot.worldPosition, rotation: foot.worldRotation };
  };
  const offsets = {
    left: prepareHumanFootOffset(body, "left", "sole")(),
    right: prepareHumanFootOffset(body, "right", "sole")(),
  };
  sole = (goal, side) =>
    AutoMovieEngineVector3.add(goal.point, AutoMovieEngineQuaternion.rotateVector(goal.rotation, offsets[side]));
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

const yawTurn = (degrees: number): IAutoMovieQuaternion => ({
  x: 0,
  y: Math.sin((degrees * Math.PI) / 360),
  z: 0,
  w: Math.cos((degrees * Math.PI) / 360),
});

const world = (
  position: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
): Extract<IAutoMovieMotionFrameTarget, { type: "world" }> => ({
  type: "world",
  transform: { position, rotation },
});

/** The left sole's frame 12 cm ahead and 8 cm up, turned 10 degrees, mirrored for the right foot. */
const plant = (side: AutoMovieHumanSide, ahead: number = 0.12) => {
  const entry: IAutoMovieVector3 = sole(leg(base(0), "left"), "left");
  const mirror: number = side === "left" ? 1 : -1;
  return {
    phases,
    side,
    target: world({ x: mirror * entry.x, y: entry.y + 0.08, z: entry.z + ahead }, yawTurn(mirror * 10)),
    start: "on" as const,
    end: "off" as const,
  };
};

const samples = (): number[] => Array.from({ length: Math.floor(phases.end / 0.1) + 1 }, (_, i) => i * 0.1);

void describe("footPlant", () => {
  test("a live plant keeps its opening warning when the support loses the closing site", (): void => {
    const props: ReturnType<typeof plant> = plant("left");
    const frame: IAutoMovieRigidTransform = props.target.transform;
    const warning: IAutoMovieMotionError = toHumanMotionError({
      kind: "reach", axis: "travel", value: "deck",
      reason: "the carrier has reached the rail", fix: "leave travel on the rail",
    }, phases.time("on"), undefined, "warning");
    const error: IAutoMovieMotionError = toHumanMotionError({
      kind: "affordance", axis: "surface", value: "deck",
      reason: "the platform has retracted", fix: "hold on a stationary support",
    }, phases.time("off"));
    type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
    const deck: IAutoMovieMotionHumanPropReader = {
      prop: { subject: "deck", frame, points: {} },
      frame: (): IAutoMovieRigidTransform => frame,
      prepareSite: (): SiteReader => (film: number): ReturnType<SiteReader> =>
        film < phases.time("off")
          ? { success: true, value: frame, warnings: [warning] }
          : { success: false, value: null, errors: [error] },
    };
    const result: ReturnType<typeof footPlant> = footPlant({
      ...context, prop: (): IAutoMovieMotionHumanPropReader => deck,
    }, {
      ...props, target: { type: "site", entity: "deck", site: "top" }, track: "live",
    });
    assert.ok(!result.success && result.value === null);
    assert.equal(result.warnings?.length, 1);
    assert.equal(result.warnings?.[0], warning);
    assert.equal(result.errors[0], error);
  });

  test("bears the sole on the frame's origin with its rotation over the window", () => {
    const props = plant("left");
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(footPlant(context, props));
    const held: IFootFrame = leg(act([part])((phases.time("on") + phases.time("off")) / 2), "left");
    // The leg goal is the placement itself: binary64 rounding only.
    assert.ok(AutoMovieEngineVector3.distance(sole(held, "left"), props.target.transform.position) <= 1e-9);
    assert.ok(Math.abs(Math.abs(AutoMovieEngineQuaternion.dot(held.rotation, yawTurn(10))) - 1) <= 1e-9);
    assert.deepEqual(part.contacts, [
      {
        part: "leftFoot",
        kind: "plant",
        support: part.contacts![0]!.support,
        start: phases.time("on") / phases.end,
        end: phases.time("off") / phases.end,
      },
    ]);
    assert.equal(part.contacts![0]!.support.kind, "ground");
  });

  test("leaves the leg before the window and the other leg throughout as the base's", () => {
    const planted: ReturnType<typeof act> = act([requireMotionValue(footPlant(context, plant("left")))]);
    for (const time of samples()) {
      if (time < phases.time("on")) assert.deepEqual(leg(planted(time), "left"), leg(base(time), "left"), `${time} s`);
      assert.deepEqual(leg(planted(time), "right"), leg(base(time), "right"), `${time} s`);
    }
  });

  test("mirrors a left plant for the right foot", () => {
    const middle: number = (phases.time("on") + phases.time("off")) / 2;
    const left: IAutoMovieVector3 = leg(act([requireMotionValue(footPlant(context, plant("left")))])(middle), "left").point;
    const right: IAutoMovieVector3 = leg(act([requireMotionValue(footPlant(context, plant("right")))])(middle), "right").point;
    // The fixture body is bilaterally symmetric to its recorded precision.
    assert.ok(AutoMovieEngineVector3.distance(right, { ...left, x: -left.x }) <= 1e-6);
  });

  test("refuses a target beyond the straight leg's reach from hip to ankle", () => {
    const length: number = AutoMovieEngineVector3.distance(
      context.body.rest[AutoMovieEngineBoneIndex.leftUpperLeg]!,
      context.body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
    );
    const error: ReturnType<typeof readMotionFinding> = readMotionFinding(footPlant(context, plant("left", 2)));
    assert.deepEqual([error.kind, error.axis], ["reach", "target"]);
    assert.ok(error.feasible?.kind === "range");
    assert.equal(error.feasible.maximum, length);
  });

  test("samples the same postures in any order", () => {
    const first: ReturnType<typeof act> = act([requireMotionValue(footPlant(context, plant("left")))]);
    const again: ReturnType<typeof act> = act([requireMotionValue(footPlant(context, plant("left")))]);
    const times: number[] = samples();
    const forward = times.map((time) => first(time));
    const backward: IAutoMovieMotionHumanPosture[] = [];
    for (let i: number = times.length - 1; i >= 0; --i) backward[i] = again(times[i]!);
    assert.deepEqual(backward, forward);
  });
});
