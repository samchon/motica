import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeSword } from "@automovie/archetypes";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFencing,
  AutoMovieMotionHumanObject,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";

/** A point at chest height 1.6 m ahead, within a lunge's reach. */
const CHEST: IAutoMovieMotionTarget = { kind: "point", frame: "world", at: { x: 0, y: 1.3, z: 1.6 } };

/** A standing fencer at the origin facing +Z, an arming sword in the right hand. */
async function fencer<P extends object>(params: P): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const sword: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "sword",
    requireArchetypeFixture(AutoMovieArchetypeSword.create({ kind: "armingSword" })),
    { at: { x: -0.25, y: 0.9, z: 0.2 }, yaw: 0, fixed: false },
  );
  return motionActionContext(body, params, {
    props: [sword],
    holds: { right: sword.subject },
    carried: { right: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } } },
  });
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

/** The decisive instant's second. */
function decisive(plan: IAutoMovieMotionHumanPrepared): number {
  return plan.events.find(({ name }) => name === plan.decisive)?.time ?? plan.end;
}

/**
 * Pin the fencing templates through their public entries.
 *
 * Scenarios:
 *
 * 1. The roof guard holds the sword hand above the shoulder and the fool
 *    holds it below, once set.
 * 2. A slash from the forehand winds the hand out to the sword side and a
 *    cut from the backhand to the other side before their decisive instants.
 * 3. A feint shown to half its stroke ends sooner than the full cut.
 * 4. A thrust at the chest carries the sword hand forward of its entry by
 *    more than a forearm at its decisive instant.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each guard, line, feint and thrust outcome.
 * @evidence contracts/development/testing.md#behavioral-verification Each beat is prepared through the public Fencing template and sampled with the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Hand heights and sides come from the fencer's own shoulder and entry wrist, and the feint's share from its authored half stroke.
 */
describe("AutoMovieMotionHumanFencing", () => {
  test("the roof guard holds the hand above the shoulder and the fool below", async () => {
    const rise = async (guard: "high" | "low"): Promise<number> => {
      const context = await fencer({ blade: "sword", guard });
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFencing.guard(context));
      const set: IAutoMovieResolvedBones = sampler(context, plan)(plan.end);
      return joint(set, "rightHand").y - joint(set, "rightUpperArm").y;
    };
    assert.ok((await rise("high")) > 0.15, "vom Tag above the head");
    assert.ok((await rise("low")) < -0.2, "Alber low");
  });

  test("a cut winds from its authored side", async () => {
    // The wrist's x at its most outward before the decisive instant: the
    // sword side is the right, -X.
    const wound = async (from: "forehand" | "backhand"): Promise<{ wrist: number; shoulder: number }> => {
      const context = await fencer({ blade: "sword", target: CHEST, from });
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFencing.cut(context));
      const sample = sampler(context, plan);
      const end: number = decisive(plan);
      const xs: number[] = Array.from({ length: 21 }, (_, i: number) => joint(sample((end * i) / 20), "rightHand").x);
      return {
        wrist: from === "forehand" ? Math.min(...xs) : Math.max(...xs),
        shoulder: joint(sample(0), "rightUpperArm").x,
      };
    };
    const forehand = await wound("forehand");
    assert.ok(forehand.wrist < forehand.shoulder - 0.1, "the forehand slash winds out past the sword shoulder");
    assert.ok((await wound("backhand")).wrist > 0, "the backhand cut winds across to the midline's other side");
  });

  test("a feint ends before the full cut", async () => {
    const full = requireMotionValue(AutoMovieMotionHumanFencing.cut(await fencer({ blade: "sword", target: CHEST })));
    const feint = requireMotionValue(AutoMovieMotionHumanFencing.cut(await fencer({ blade: "sword", target: CHEST, feint: 0.5 })));
    assert.ok(feint.end < full.end, `the feint ends at ${feint.end}, before ${full.end}`);
  });

  test("a thrust carries the sword hand forward", async () => {
    const context = await fencer({ blade: "sword", target: CHEST });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFencing.thrust(context));
    const sample = sampler(context, plan);
    const entry: IAutoMovieResolvedBones = sample(0);
    const forearm: number = Math.hypot(
      ...(["x", "y", "z"] as const).map((k) => joint(entry, "rightLowerArm")[k] - joint(entry, "rightHand")[k]),
    );
    assert.ok(joint(sample(decisive(plan)), "rightHand").z - joint(entry, "rightHand").z > forearm, "the hand goes forward more than a forearm");
  });
});
