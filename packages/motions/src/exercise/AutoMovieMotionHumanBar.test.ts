import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import {
  AutoMovieArchetypeParallelBars,
  AutoMovieArchetypePullUpBar,
} from "@automovie/archetypes";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanBar,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
} from "../index";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";

/** Seconds of agreement between an authored and a planned instant. */
const SECONDS: number = 1e-6;

/** Metres a held hand may sit from its station. */
const HELD: number = 0.06;

/** The overhead bar's height, within a standing adult's reach on the toes. */
const BAR_HEIGHT: number = 2.15;

/** The parallel bars' height and spacing, inside the dip station's bands (1.2 to 1.4 m high, 0.5 to 0.6 m apart). */
const DIPS: { height: number; spacing: number } = { height: 1.3, spacing: 0.52 };

/** The seconds of the named cue, or -1 when the plan lacks it. */
function at(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  return plan.events.find((event) => event.name === name)?.time ?? -1;
}

/** A standing performer at the origin facing +Z, the bars staged over or around it. */
async function athlete<P extends object>(
  params: P,
): Promise<IAutoMovieMotionHumanActionContext<P>> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const props: IAutoMovieMotionHumanProp[] = [
    AutoMovieMotionHumanObject.prop(
      "bar",
      requireArchetypeFixture(AutoMovieArchetypePullUpBar.create({ kind: "gym", height: BAR_HEIGHT, length: 1.2 })),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0, fixed: true },
    ),
    AutoMovieMotionHumanObject.prop(
      "dips",
      requireArchetypeFixture(AutoMovieArchetypeParallelBars.create({
        kind: "dipStation",
        height: DIPS.height,
        spacing: DIPS.spacing,
      })),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0, fixed: true },
    ),
  ];
  return motionActionContext(body, params, { props });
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

/** The distance between two points. */
function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** The inside angle at the elbow, degrees: 180 straight. */
function elbow(bones: IAutoMovieResolvedBones, side: "left" | "right"): number {
  const shoulder: IAutoMovieVector3 = joint(bones, `${side}UpperArm`);
  const e: IAutoMovieVector3 = joint(bones, `${side}LowerArm`);
  const wrist: IAutoMovieVector3 = joint(bones, `${side}Hand`);
  const u: IAutoMovieVector3 = { x: shoulder.x - e.x, y: shoulder.y - e.y, z: shoulder.z - e.z };
  const v: IAutoMovieVector3 = { x: wrist.x - e.x, y: wrist.y - e.y, z: wrist.z - e.z };
  const cos: number = (u.x * v.x + u.y * v.y + u.z * v.z) / (Math.hypot(u.x, u.y, u.z) * Math.hypot(v.x, v.y, v.z));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** The mean height of both shoulders. */
function shoulders(bones: IAutoMovieResolvedBones): number {
  return (joint(bones, "leftUpperArm").y + joint(bones, "rightUpperArm").y) / 2;
}

/** The lower of the two ankles' heights. */
function ankles(bones: IAutoMovieResolvedBones): number {
  return Math.min(joint(bones, "leftFoot").y, joint(bones, "rightFoot").y);
}

/**
 * Pin the bar templates' clocks and the postures they reach at their cues.
 *
 * Scenarios:
 *
 * 1. Two pull-ups from standing: the hands take the bar 0.6 m apart at
 *    `grip` with the feet down, the feet leave the floor at `hang`, the chin
 *    reaches the bar at each `top<i>` with the elbows bent past square, the
 *    body returns to the hang at `bottom<i>`, and it stands again at `stood`.
 * 2. A chin-up takes the bar 0.4 m apart and stays hanging at the end.
 * 3. A hanging knee raise brings the knees up level with the hips.
 * 4. Two dips: the palms press on the parallel bars, the arms straighten
 *    into the support with the feet off the floor, and each bottom lowers
 *    the shoulders with the elbows square.
 * 5. Supported knee raises bring the knees level in the support.
 * 6. A count that is not a positive whole number is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each set's cues and the postures reached at them.
 * @evidence contracts/development/testing.md#behavioral-verification Each set is prepared through the public template, and its poses are sampled at the cues and compared with the staged bars' own geometry.
 */
describe("AutoMovieMotionHumanBar", () => {
  test("pull-ups take the bar, lift the chin to it and come back down", async () => {
    const context = await athlete<AutoMovieMotionHumanBar.IPullUp>({
      bar: { type: "site", entity: "bar", site: "bar" },
      count: 2,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanBar.pullUp(context));
    const cues: [string, number][] = [
      ["grip", 1],
      ["hang", 1.6],
      ["top1", 2.6],
      ["bottom1", 4.1],
      ["top2", 5.1],
      ["bottom2", 6.6],
      ["landed", 7.4],
      ["stood", 8.2],
    ];
    for (const [name, second] of cues)
      assert.ok(nclose(at(plan, name), second, SECONDS), `${name} at ${second} s, not ${at(plan, name)}`);
    assert.ok(nclose(plan.end, 8.2, SECONDS), "the set ends standing at 8.2 s");
    for (const side of ["left", "right"] as const)
      assert.ok(
        plan.contacts.some(({ part, kind, support }) =>
          part === `${side}Hand` && kind === "grip" && support.kind === "prop" && support.subject === "bar"),
        `the ${side} hand grips the bar`,
      );

    const sample = sampler(context, plan);
    const standing: IAutoMovieResolvedBones = sample(0);
    const floor: number = ankles(standing);
    const grip: IAutoMovieResolvedBones = sample(1);
    // The left hand takes the bar's +X side, 0.3 m from its middle.
    assert.ok(distance(joint(grip, "leftHand"), { x: 0.3, y: BAR_HEIGHT, z: 0 }) < 2 * HELD, "left hand on the bar");
    assert.ok(distance(joint(grip, "rightHand"), { x: -0.3, y: BAR_HEIGHT, z: 0 }) < 2 * HELD, "right hand on the bar");
    assert.ok(ankles(grip) < floor + 0.1, "the feet are still down at grip");

    const hang: IAutoMovieResolvedBones = sample(1.6);
    assert.ok(ankles(hang) > floor + 0.1, "the feet leave the floor in the hang");
    assert.ok(elbow(hang, "left") > 150 && elbow(hang, "right") > 150, "the arms hang straight");

    const top: IAutoMovieResolvedBones = sample(2.6);
    assert.ok(shoulders(top) - shoulders(hang) > 0.25, "the pull lifts the shoulders more than a quarter metre");
    assert.ok(joint(top, "head").y > BAR_HEIGHT - 0.2, "the chin comes up to the bar");
    assert.ok(elbow(top, "left") < 100 && elbow(top, "right") < 100, "the elbows bend past square at the top");
    // The bar lies across the fingers at the knuckles, and the closed hand
    // turns about it as the forearm comes up under it: the knuckles stay on
    // the bar while the wrist swings round.
    const slip: number = distance(joint(top, "leftMiddleProximal"), joint(grip, "leftMiddleProximal"));
    assert.ok(
      slip < HELD,
      `the left grip holds through the pull: ${JSON.stringify(joint(top, "leftMiddleProximal"))} at the top against ${JSON.stringify(joint(grip, "leftMiddleProximal"))} at the grip`,
    );

    const bottom: IAutoMovieResolvedBones = sample(4.1);
    assert.ok(nclose(shoulders(bottom), shoulders(hang), 0.05), "the body comes back down to the hang");

    const stood: IAutoMovieResolvedBones = sample(8.2);
    assert.ok(ankles(stood) < floor + 0.05, "the feet are back on the floor");
    assert.ok(joint(stood, "leftHand").y < shoulders(stood), "the hands have let go and come down");
  });

  test("a chin-up takes a close grip and stays on the bar", async () => {
    const context = await athlete<AutoMovieMotionHumanBar.IPullUp>({
      bar: { type: "site", entity: "bar", site: "bar" },
      count: 1,
      grip: "underhand",
      stay: true,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanBar.pullUp(context));
    assert.ok(nclose(plan.end, 4.1, SECONDS), "the set ends hanging at bottom1, 4.1 s");
    assert.equal(at(plan, "stood"), -1, "a staying set does not stand");
    const sample = sampler(context, plan);
    const top: IAutoMovieResolvedBones = sample(2.6);
    assert.ok(nclose(distance(joint(top, "leftHand"), joint(top, "rightHand")), 0.4, 2 * HELD), "the hands are 0.4 m apart");
    assert.ok(joint(top, "head").y > BAR_HEIGHT - 0.2, "the chin comes up to the bar");
    assert.ok(ankles(sample(4.1)) > ankles(sample(0)) + 0.1, "the body still hangs at the end");
  });

  test("a hanging knee raise brings the knees up level with the hips", async () => {
    const context = await athlete<AutoMovieMotionHumanBar.IOverhead>({
      bar: { type: "site", entity: "bar", site: "bar" },
      count: 1,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanBar.hangingKneeRaise(context));
    assert.ok(nclose(at(plan, "raised1"), 2.6, SECONDS) && nclose(at(plan, "lowered1"), 3.6, SECONDS), "raised at 2.6 s, lowered at 3.6 s");
    const sample = sampler(context, plan);
    const raised: IAutoMovieResolvedBones = sample(2.6);
    assert.ok(nclose(joint(raised, "leftLowerLeg").y, joint(raised, "leftUpperLeg").y, 0.15), "the thigh is level at raised1");
    const lowered: IAutoMovieResolvedBones = sample(3.6);
    assert.ok(joint(lowered, "leftUpperLeg").y - joint(lowered, "leftLowerLeg").y > 0.25, "the knee hangs below the hip at lowered1");
  });

  test("dips press up into the support and lower to square elbows", async () => {
    const context = await athlete<AutoMovieMotionHumanBar.IParallel>({
      left: { type: "site", entity: "dips", site: "barLeft" },
      right: { type: "site", entity: "dips", site: "barRight" },
      count: 2,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanBar.dip(context));
    const cues: [string, number][] = [
      ["grip", 1],
      ["support", 1.6],
      ["bottom1", 3.1],
      ["top1", 4.1],
      ["bottom2", 5.6],
      ["top2", 6.6],
      ["landed", 7.4],
      ["stood", 8.2],
    ];
    for (const [name, second] of cues)
      assert.ok(nclose(at(plan, name), second, SECONDS), `${name} at ${second} s, not ${at(plan, name)}`);
    const sample = sampler(context, plan);
    const floor: number = ankles(sample(0));
    const support: IAutoMovieResolvedBones = sample(1.6);
    // Each palm presses on its own bar, half the spacing to its side.
    assert.ok(nclose(joint(support, "leftHand").x, DIPS.spacing / 2, HELD), "left palm over the left bar");
    assert.ok(nclose(joint(support, "rightHand").x, -DIPS.spacing / 2, HELD), "right palm over the right bar");
    assert.ok(ankles(support) > floor + 0.1, "the feet leave the floor in the support");
    assert.ok(elbow(support, "left") > 150 && elbow(support, "right") > 150, "the arms are straight in the support");
    const bottom: IAutoMovieResolvedBones = sample(3.1);
    assert.ok(shoulders(support) - shoulders(bottom) > 0.15, "the dip lowers the shoulders");
    assert.ok(elbow(bottom, "left") < 110 && elbow(bottom, "right") < 110, "the elbows are near square at the bottom");
    assert.ok(nclose(shoulders(sample(4.1)), shoulders(support), 0.05), "the press returns to the support");
    assert.ok(ankles(sample(8.2)) < floor + 0.05, "the feet are back on the floor");
  });

  test("a supported knee raise brings the knees level in the support", async () => {
    const context = await athlete<AutoMovieMotionHumanBar.IParallel>({
      left: { type: "site", entity: "dips", site: "barLeft" },
      right: { type: "site", entity: "dips", site: "barRight" },
      count: 1,
      stay: true,
    });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanBar.supportedKneeRaise(context));
    assert.ok(nclose(plan.end, 3.6, SECONDS), "the set ends in the support at lowered1, 3.6 s");
    const raised: IAutoMovieResolvedBones = sampler(context, plan)(2.6);
    assert.ok(nclose(joint(raised, "rightLowerLeg").y, joint(raised, "rightUpperLeg").y, 0.15), "the thigh is level at raised1");
  });

  test("refuses a count that is not a positive whole number", async () => {
    for (const count of [0, 1.5]) {
      const context = await athlete<AutoMovieMotionHumanBar.IPullUp>({
        bar: { type: "site", entity: "bar", site: "bar" },
        count,
      });
      const refused: HumanMotionAbort | null = captureRefusal(
        isHumanMotionAbort,
        () => AutoMovieMotionHumanBar.pullUp(context),
      );
      assert.deepEqual([refused?.kind, refused?.axis], ["parameter", "count"], `count ${count}`);
    }
  });
});
