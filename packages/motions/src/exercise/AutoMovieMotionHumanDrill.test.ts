import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDrill,
  AutoMovieMotionHumanEvaluator,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/** Seconds of agreement between an authored and a planned instant. */
const SECONDS: number = 1e-6;

/** The seconds of the named cue, or -1 when the plan lacks it. */
function at(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  return plan.events.find((event) => event.name === name)?.time ?? -1;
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

/** The feet a plan bears on. */
function bearing(plan: IAutoMovieMotionHumanPrepared): string[] {
  return plan.contacts.filter(({ kind }) => kind === "plant").map(({ part }) => part);
}

/**
 * Pin the standing drill rows' cues, bearing feet and the poses they reach.
 *
 * Scenarios:
 *
 * 1. Two squats publish their departure and arrival cues in order on the
 *    row's seconds beside the feet's support window, bear on both feet, and at each bottom drop the hips by
 *    more than a sixth of the leg's length below their entry height.
 * 2. A right knee raise bears on the left foot and lifts the right knee more
 *    than 0.3 m above the left; the left side mirrors both.
 * 3. A tree pose bears on the left foot, lifts the right ankle above the left
 *    knee's height and holds both wrists above the head.
 * 4. A quad stretch lifts the right ankle behind and above the left knee.
 * 5. A zero count and a negative hold refuse on their parameters.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the rows' cues, bearing feet, mirrored side, sampled pose outcomes and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public drill template with a stored body on a standing entry, inspects cue order and times and the plant windows, and samples the prepared posture at the arrivals.
 * @evidence contracts/development/testing.md#independent-expectations Cue times are running sums of the row's authored seconds. Pose bounds come from the displayed entry joints and the body's own leg length, not from the row's angles.
 */
describe("exercise drill template plan", () => {
  test("Two squats lower and rise on the row's seconds", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { kind: "squat" as const, count: 2 });
    const squat: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDrill.drill(context));
    // The brace publishes its own window as `support1.start` and `support1.end`; the drill's cues are the rest.
    const names: string[] = squat.events.map(({ name }) => name);
    assert.deepStrictEqual(names.filter((name) => !/^support\d+\.(start|end)$/.test(name)), [
      "enter", "lower1", "bottom1", "rise1", "top1", "lower2", "bottom2", "rise2", "top2", "release", "relax",
    ], "the cues repeat in order");
    assert.ok(names.includes("support1.start") && names.includes("support1.end"), "the feet's support window is published");
    assert.ok(nclose(at(squat, "bottom1"), 2.1, SECONDS) && nclose(at(squat, "top1"), 3.3, SECONDS) && nclose(squat.end, 6.6, SECONDS), "0.6 s to enter, 1.5 s down, 1.2 s up, 0.6 s to release");
    assert.deepStrictEqual(bearing(squat), ["leftFoot", "rightFoot"], "both feet bear");
    const entry: IAutoMovieResolvedBones = motionActionContext.prepareDisplay(body)(context.entry.posture).bones;
    const leg: number = joint(entry, "rightUpperLeg").y - joint(entry, "rightFoot").y;
    const sample = sampler(context, squat);
    for (const i of [1, 2]) {
      const drop: number = joint(entry, "hips").y - joint(sample(at(squat, `bottom${i}`)), "hips").y;
      assert.ok(drop > leg / 6, `the hips drop ${drop.toFixed(3)} m at bottom${i}`);
    }
  });

  test("A knee raise lifts the working knee over the bearing foot, mirrored by side", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [side, other] of [["right", "left"], ["left", "right"]] as const) {
      const context = motionActionContext(body, { kind: "kneeRaise" as const, side, count: 1 });
      const raise: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDrill.drill(context));
      assert.deepStrictEqual(bearing(raise), [`${other}Foot`], `a ${side} raise bears on the ${other} foot`);
      const top: IAutoMovieResolvedBones = sampler(context, raise)(at(raise, "top1"));
      const lift: number = joint(top, `${side}LowerLeg`).y - joint(top, `${other}LowerLeg`).y;
      assert.ok(lift > 0.3, `the ${side} knee rises ${lift.toFixed(3)} m over the ${other}`);
    }
  });

  test("A tree pose stands on one leg with the arms overhead", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { kind: "treePose" as const, hold: 2 });
    const tree: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDrill.drill(context));
    assert.deepStrictEqual(bearing(tree), ["leftFoot"], "the left foot bears");
    const held: IAutoMovieResolvedBones = sampler(context, tree)(at(tree, "held1") + 1);
    assert.ok(joint(held, "rightFoot").y > joint(held, "leftLowerLeg").y, "the right ankle is above the left knee");
    for (const side of ["left", "right"] as const)
      assert.ok(joint(held, `${side}Hand`).y > joint(held, "head").y, `the ${side} wrist is above the head`);
  });

  test("A quad stretch draws the heel up behind", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { kind: "quadStretch" as const, hold: 2 });
    const stretch: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDrill.drill(context));
    const held: IAutoMovieResolvedBones = sampler(context, stretch)(at(stretch, "held1") + 1);
    assert.ok(joint(held, "rightFoot").y > joint(held, "leftLowerLeg").y, "the right ankle is above the left knee");
    assert.ok(joint(held, "rightFoot").z < joint(held, "rightLowerLeg").z, "the right ankle is behind its knee");
  });

  test("Invalid counts and holds refuse", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const [params, axis] of [
      [{ kind: "squat", count: 0 }, "count"],
      [{ kind: "treePose", hold: -1 }, "hold"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanDrill.drill(motionActionContext(body, params)),
      );
      assert.deepStrictEqual([refusal.kind, refusal.axis], ["parameter", axis], `${axis} refuses`);
    }
  });
});
