import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import { AutoMovieArchetypeSword } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSword,
  IAutoMovieMotionHumanSwordGuard,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanWeapon,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/** A standing swordsman at the origin facing +Z, an arming sword in the right hand. */
async function swordsman(): Promise<IAutoMovieMotionHumanActionContext> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const sword: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "sword",
    requireArchetypeFixture(AutoMovieArchetypeSword.create({ kind: "armingSword" })),
    { at: { x: -0.25, y: 0.9, z: 0.2 }, yaw: 0, fixed: false },
  );
  return motionActionContext(body, {}, {
    props: [sword],
    holds: { right: sword.subject },
    carried: {
      right: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    },
  });
}

/** Prepare one staged beat through the public weapon entry. */
function staged(
  context: IAutoMovieMotionHumanActionContext,
  staging: AutoMovieMotionHumanWeapon.StagedBlade,
): IAutoMovieMotionHumanPrepared {
  return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
    context,
    requireMotionValue(AutoMovieMotionHumanWeapon.stageBlade(context, staging)),
  ));
}

/** A plan's world bones at an action second. */
function sampler(
  context: IAutoMovieMotionHumanActionContext,
  plan: IAutoMovieMotionHumanPrepared,
): (t: number) => IAutoMovieResolvedBones {
  const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, plan);
  const display = motionActionContext.prepareDisplay(context.body);
  return (t: number) => display(read(t, [], undefined, context.entry.posture)).bones;
}

/** A bone's world joint, copied out of the reused pose. */
function joint(bones: IAutoMovieResolvedBones, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
  const { x, y, z } = bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  return { x, y, z };
}

/**
 * The blade's direction from hilt to point in the swordsman's parts: the
 * prop's +Y carried on the right hand, `out` toward the right (-X), `up` +Y
 * and `forward` +Z.
 */
function blade(bones: IAutoMovieResolvedBones): IAutoMovieMotionHumanSword.IParts {
  const d: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    bones[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
    { x: 0, y: 1, z: 0 },
  );
  return { out: -d.x, up: d.y, forward: d.z };
}

/** Where a guard holds the hand and points the blade, read off its figure. */
interface IGuardExpectation {
  /** The wrist's height above the right shoulder, metres: [least, most]. */
  rise: [number, number];

  /** Whether the blade's direction meets the figure. */
  points: (dir: IAutoMovieMotionHumanSword.IParts) => boolean;

  /** The figure, for the message. */
  figure: string;
}

/**
 * Each guard's figure, after Ringeck's gloss of Liechtenauer and the hanging
 * guard: the hilt above the head or at the shoulder with the point up and
 * back (vom Tag), before the belly with the point at the face (Pflug), low
 * with the point to the ground ahead (Alber), beside the head with the point
 * at the face (Ochs), high with the point hanging down, and low behind with
 * the point trailing back (Nebenhut).
 */
const GUARDS: Record<IAutoMovieMotionHumanSwordGuard.Guard, IGuardExpectation> = {
  high: { rise: [0.15, 1], points: (d) => d.up > 0.5 && d.forward < 0, figure: "above the head, point up and back" },
  shoulder: { rise: [-0.2, 0.2], points: (d) => d.up > 0.5 && d.forward < 0, figure: "at the shoulder, point up and back" },
  middle: { rise: [-1, -0.2], points: (d) => d.forward > 0.6 && d.up > 0, figure: "before the belly, point rising forward" },
  low: { rise: [-1, -0.2], points: (d) => d.forward > 0.4 && d.up < -0.3, figure: "low, point to the ground ahead" },
  ox: { rise: [0.05, 1], points: (d) => d.forward > 0.6 && nclose(d.up, 0, 0.4), figure: "beside the head, point forward" },
  hanging: { rise: [0.05, 1], points: (d) => d.up < -0.5, figure: "high, point hanging down" },
  tail: { rise: [-1, -0.25], points: (d) => d.forward < -0.5 && d.up < 0, figure: "low behind, point trailing back" },
};

/**
 * Pin the staged blade's named guards and the authored line of a cut.
 *
 * Scenarios:
 *
 * 1. Each of the seven guards, staged through `stageBlade` with its name,
 *    holds the sword hand at its figure's height against the shoulder and
 *    points the blade the figure's way, once set at the end of the beat.
 * 2. An unnamed guard is the middle guard.
 * 3. A cut from above and one from below each stage and move the hand.
 * 4. A cut from below winds the hand lower and a cut from above higher than
 *    the other, and a cut with no line is the cut from above.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name every guard's figure and the cut's two lines.
 * @evidence contracts/development/testing.md#behavioral-verification Each beat is prepared through the public `Weapon.stageBlade` entry and sampled with the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations The hand heights and blade directions are read off the treatises' figures, not the guard table's numbers.
 */
describe("AutoMovieMotionHumanWeapon.stageBlade guards and cut lines", () => {
  for (const [guard, expected] of Object.entries(GUARDS) as [IAutoMovieMotionHumanSwordGuard.Guard, IGuardExpectation][])
    test(`the ${guard} guard holds the hand and blade ${expected.figure}`, async () => {
      const context: IAutoMovieMotionHumanActionContext = await swordsman();
      const plan: IAutoMovieMotionHumanPrepared = staged(context, {
        type: "guard",
        params: { blade: "sword", guard, duration: 1 },
      });
      const set: IAutoMovieResolvedBones = sampler(context, plan)(plan.end);
      const rise: number = joint(set, "rightHand").y - joint(set, "rightUpperArm").y;
      assert.ok(rise >= expected.rise[0] && rise <= expected.rise[1], `${guard}: the wrist rises ${rise} m over the shoulder`);
      const dir: IAutoMovieMotionHumanSword.IParts = blade(set);
      assert.ok(expected.points(dir), `${guard}: the blade points ${JSON.stringify(dir)}`);
    });

  test("an unnamed guard is the middle guard", async () => {
    const context: IAutoMovieMotionHumanActionContext = await swordsman();
    const named: IAutoMovieMotionHumanPrepared = staged(context, { type: "guard", params: { blade: "sword", guard: "middle" } });
    const unnamed: IAutoMovieMotionHumanPrepared = staged(context, { type: "guard", params: { blade: "sword" } });
    const a: IAutoMovieVector3 = joint(sampler(context, named)(named.end), "rightHand");
    const b: IAutoMovieVector3 = joint(sampler(context, unnamed)(unnamed.end), "rightHand");
    assert.ok(vclose(a, b, 1e-9), "the same hand place");
  });

  /** The highest and lowest wrist heights before the cut's decisive instant. */
  const wind = (context: IAutoMovieMotionHumanActionContext, from?: IAutoMovieMotionHumanSword.Line): [number, number] => {
    const plan: IAutoMovieMotionHumanPrepared = staged(context, {
      type: "cut",
      params: { blade: "sword", ...(from === undefined ? {} : { from }) },
    });
    const decisive: number = plan.events.find(({ name }) => name === plan.decisive)?.time ?? plan.end;
    const sample = sampler(context, plan);
    const heights: number[] = Array.from({ length: 21 }, (_, i: number) => joint(sample((decisive * i) / 20), "rightHand").y);
    return [Math.max(...heights), Math.min(...heights)];
  };

  for (const from of ["above", "below"] as const)
    test(`a cut from ${from} is staged and winds the hand`, async () => {
      const [top, bottom]: [number, number] = wind(await swordsman(), from);
      assert.ok(top > bottom, `${from}: the hand travels from ${top} to ${bottom}`);
    });

  test("a cut keeps its authored line, from above when none is given", async () => {
    const context: IAutoMovieMotionHumanActionContext = await swordsman();
    const above: [number, number] = wind(context, "above");
    const below: [number, number] = wind(context, "below");
    const unnamed: [number, number] = wind(context);
    assert.ok(above[0] - below[0] > 0.3, `the cut from above winds higher: ${above[0]} against ${below[0]}`);
    assert.ok(above[1] - below[1] > 0.3, `the cut from below winds lower: ${below[1]} against ${above[1]}`);
    assert.ok(nclose(unnamed[0], above[0], 1e-9) && nclose(unnamed[1], above[1], 1e-9), "no line is the cut from above");
  });
});
