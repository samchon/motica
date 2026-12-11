import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionTargetProp,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanMat,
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

/** A plan's posture and world bones at an action second. */
function sampler(
  body: IAutoMovieMotionHumanBody,
  context: IAutoMovieMotionHumanActionContext,
  plan: IAutoMovieMotionHumanPrepared,
): (t: number) => { posture: IAutoMovieMotionHumanPosture; bones: IAutoMovieResolvedBones } {
  const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
  const display = motionActionContext.prepareDisplay(body);
  return (t: number) => {
    const posture: IAutoMovieMotionHumanPosture = structuredClone(
      read(t, [], undefined, context.entry.posture),
    );
    return { posture, bones: display(posture).bones };
  };
}

/** A bone's world joint. */
function joint(bones: IAutoMovieResolvedBones, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
  return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
}

/** The midpoint of the two sides' joints of a bone. */
function mid(bones: IAutoMovieResolvedBones, left: AutoMovieHumanoidBone, right: AutoMovieHumanoidBone): IAutoMovieVector3 {
  const a: IAutoMovieVector3 = joint(bones, left);
  const b: IAutoMovieVector3 = joint(bones, right);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

/** The distance between two points. */
function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/** The distance from a point to the line through two others. */
function offLine(p: IAutoMovieVector3, a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  const ab: IAutoMovieVector3 = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const ap: IAutoMovieVector3 = { x: p.x - a.x, y: p.y - a.y, z: p.z - a.z };
  const cross: IAutoMovieVector3 = {
    x: ab.y * ap.z - ab.z * ap.y,
    y: ab.z * ap.x - ab.x * ap.z,
    z: ab.x * ap.y - ab.y * ap.x,
  };
  return Math.hypot(cross.x, cross.y, cross.z) / Math.hypot(ab.x, ab.y, ab.z);
}

/**
 * Pin the mat exercise plans on the supported-stance planner.
 *
 * Scenarios:
 *
 * 1. Two push-ups from standing go down at `palms` and `plank`, lower and
 *    press at `bottom1`, `top1`, `bottom2`, `top2` a second apart, then step
 *    in and stand at `stood`, with the palms bearing until the stand and the
 *    feet through the end. At each top the elbows are straight; at each
 *    bottom they are bent past 60 degrees and the shoulders have dropped by
 *    more than half the forearm's length toward the mat.
 * 2. A set that stays down ends at its last `top` in the front support with
 *    the palms still bearing.
 * 3. A plank goes down the same way, holds to `held` for its authored
 *    seconds and stands. Midway through the hold the hips lie on the line
 *    from the shoulders to the ankles and the wrists are near the mat.
 * 4. A fractional or zero count and a zero hold refuse on their parameters.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each cue the mat rows publish, the descent, the repetitions, the hold, the rise, the sampled pose outcomes and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public pushUp and plank templates with a stored body from a standing entry, inspects the cue times and contact windows, and samples the prepared posture at the cues.
 * @evidence contracts/development/testing.md#independent-expectations Each stance's authored move is one second, so the cue times are the running sum of whole stances: three to go down, two a repetition, three to stand. The pose bounds come from the body's own forearm length, the mat at height zero and the straight line a plank holds the body in.
 */
describe("exercise mat template plan", () => {
  test("Two push-ups go down, lower and press on a one-second cadence and stand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { count: 2 });
    const set: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.pushUp(context));
    const cues: readonly [string, number][] = [
      ["palms", 1],
      ["plank", 3],
      ["bottom1", 4],
      ["top1", 5],
      ["bottom2", 6],
      ["top2", 7],
      ["stood", 10],
    ];
    for (const [name, second] of cues)
      assert.ok(nclose(at(set, name), second, SECONDS), `${name} at ${second} s`);
    assert.ok(nclose(set.end, 10, SECONDS), "the set ends standing at 10 s");
    assert.deepStrictEqual(set.yields, ["head"], "the working arms stay with the set");
    for (const hand of ["leftHand", "rightHand"] as const)
      assert.ok(set.contacts.some(({ part, end }) => part === hand && end < 1), `${hand} lets go before the end`);
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(set.contacts.some(({ part, end }) => part === foot && nclose(end, 1)), `${foot} bears through the end`);

    const sample = sampler(body, context, set);
    const entry: IAutoMovieResolvedBones = motionActionContext.prepareDisplay(body)(context.entry.posture).bones;
    const forearm: number = distance(joint(entry, "rightLowerArm"), joint(entry, "rightHand"));
    for (const i of [1, 2]) {
      const top = sample(at(set, `top${i}`));
      const bottom = sample(at(set, `bottom${i}`));
      for (const side of ["left", "right"] as const) {
        assert.ok((top.posture.joints[`${side}LowerArm`]?.[0] ?? 180) < 20, `the ${side} elbow is straight at top${i}`);
        assert.ok((bottom.posture.joints[`${side}LowerArm`]?.[0] ?? 0) > 60, `the ${side} elbow bends at bottom${i}`);
      }
      const drop: number =
        mid(top.bones, "leftUpperArm", "rightUpperArm").y -
        mid(bottom.bones, "leftUpperArm", "rightUpperArm").y;
      assert.ok(drop > forearm / 2, `the shoulders drop ${drop.toFixed(3)} m toward the mat at bottom${i}`);
    }
  });

  test("A set that stays down ends in the front support", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const set: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.pushUp(
      motionActionContext(body, { count: 1, stay: true }),
    ));
    assert.ok(nclose(at(set, "top1"), 5, SECONDS) && nclose(set.end, 5, SECONDS), "the set ends at its last top");
    assert.strictEqual(at(set, "stood"), -1, "no stand follows");
    for (const part of ["leftHand", "rightHand", "leftFoot", "rightFoot"] as const)
      assert.ok(set.contacts.some((contact) => contact.part === part && nclose(contact.end, 1)), `${part} bears at the end`);
  });

  test("A plank holds a straight line for its authored seconds and stands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, { hold: 4 });
    const plank: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.plank(context));
    assert.ok(nclose(at(plank, "plank"), 3, SECONDS) &&
        nclose(at(plank, "held"), 7, SECONDS) &&
        nclose(at(plank, "stood"), 10, SECONDS) &&
        nclose(plank.end, 10, SECONDS), "down by 3 s, held to 7 s, standing at 10 s");
    const { bones } = sampler(body, context, plank)(5);
    const shoulders: IAutoMovieVector3 = mid(bones, "leftUpperArm", "rightUpperArm");
    const hips: IAutoMovieVector3 = mid(bones, "leftUpperLeg", "rightUpperLeg");
    const ankles: IAutoMovieVector3 = mid(bones, "leftFoot", "rightFoot");
    const sag: number = offLine(hips, shoulders, ankles);
    assert.ok(sag < 0.06, `the hips lie ${sag.toFixed(3)} m off the shoulder-ankle line`);
    for (const hand of ["leftHand", "rightHand"] as const)
      assert.ok(joint(bones, hand).y < 0.12, `the ${hand} wrist is near the mat`);
    assert.ok(shoulders.y > hips.y && hips.y > ankles.y, "the line slopes down from the shoulders to the ankles");
  });

  test("Invalid counts and holds refuse", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const count of [0, 1.5]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.pushUp(motionActionContext(body, { count })));
      assert.deepStrictEqual([refusal?.kind, refusal?.path], ["parameter", "count"], `count ${count} refuses`);
    }
    const still: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.plank(motionActionContext(body, { hold: 0 })));
    assert.deepStrictEqual([still?.kind, still?.path], ["parameter", "hold"], "a zero hold refuses");
  });
});

/** A standing context for the m-average body and a mat set. */
async function standing<P extends object>(params: P): Promise<{
  body: IAutoMovieMotionHumanBody;
  context: IAutoMovieMotionHumanActionContext<P>;
}> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  return { body, context: motionActionContext(body, params) };
}

/**
 * Pin the floor rows' cues and the poses they reach.
 *
 * Scenarios:
 *
 * 1. A crunch from standing crouches with the palms behind (`palms`), sits
 *    (`seated`) and lies back (`lying`) a second each, then curls at `curl1`
 *    with the shoulders lifted above their lying height while the hips stay
 *    down, and lies back at `lower1`.
 * 2. A sit-up brings the head above half its standing height at `up1`.
 * 3. A bicycle crunch draws the left knee nearer the chest than the right
 *    at `left1`, the feet off the mat, and the right at `right1`.
 * 4. A lying leg raise lifts the ankles above half the leg's length at
 *    `raise1` and lays them down at `lower1`.
 * 5. A glute bridge lifts the hips above their lying height at `bridge1`.
 * 6. A Russian twist turns the shoulder line one way at `left1` and the
 *    other at `right1`.
 * 7. A bird dog on hands and knees reaches the right wrist ahead of the head
 *    and lifts the left ankle to the hips' height at `reachRight1`.
 * 8. A mountain climber drives the left knee ahead of the right at `left1`.
 * 9. A negative hold refuses on its parameter.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each row's cues and the pose each reaches.
 * @evidence contracts/development/testing.md#behavioral-verification Calls each public mat template from a standing entry and samples the prepared posture at its cues.
 * @evidence contracts/development/testing.md#independent-expectations Cue times are running sums of the authored move seconds; pose bounds come from the body's own heights and segment lengths at the entry and the mat at height zero.
 */
describe("exercise mat floor rows", () => {
  test("A crunch lies back from standing, curls the shoulders and lays them down", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.crunch(context));
    for (const [name, second] of [["palms", 1], ["seated", 2], ["lying", 3], ["curl1", 4], ["lower1", 5]] as const)
      assert.ok(nclose(at(plan, name), second, SECONDS), `${name} at ${second} s, not ${at(plan, name)}`);
    const sample = sampler(body, context, plan);
    const lying: IAutoMovieResolvedBones = sample(3).bones;
    const curl: IAutoMovieResolvedBones = sample(4).bones;
    const shoulders = (b: IAutoMovieResolvedBones): number => mid(b, "leftUpperArm", "rightUpperArm").y;
    assert.ok(shoulders(lying) < 0.3, `the shoulders lie near the mat: ${shoulders(lying)}`);
    assert.ok(shoulders(curl) - shoulders(lying) > 0.1, "the crunch lifts the shoulders");
    assert.ok(nclose(joint(curl, "hips").y, joint(lying, "hips").y, 0.05), "the hips stay down");
    assert.ok(nclose(shoulders(sample(5).bones), shoulders(lying), 0.05), "the shoulders lie back down");
  });

  test("A sit-up brings the head up toward the knees", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.sitUp(context));
    const sample = sampler(body, context, plan);
    const stood: number = joint(sample(0).bones, "head").y;
    assert.ok(joint(sample(at(plan, "up1")).bones, "head").y > stood / 2, "the head rises above half its standing height");
    assert.ok(joint(sample(at(plan, "down1")).bones, "head").y < 0.35, "the head lies back down");
  });

  test("A bicycle crunch draws each knee in turn toward the chest", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.bicycleCrunch(context));
    const sample = sampler(body, context, plan);
    const reach = (b: IAutoMovieResolvedBones, side: "left" | "right"): number =>
      distance(joint(b, `${side}LowerLeg`), joint(b, "chest"));
    const left: IAutoMovieResolvedBones = sample(at(plan, "left1")).bones;
    const right: IAutoMovieResolvedBones = sample(at(plan, "right1")).bones;
    assert.ok(reach(left, "left") < reach(left, "right") - 0.1, "the left knee is drawn in at left1");
    assert.ok(reach(right, "right") < reach(right, "left") - 0.1, "the right knee is drawn in at right1");
    assert.ok(Math.min(joint(left, "leftFoot").y, joint(left, "rightFoot").y) > 0.15, "the feet are off the mat");
  });

  test("A lying leg raise lifts the straight legs and lays them down", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.lyingLegRaise(context));
    const sample = sampler(body, context, plan);
    const entry: IAutoMovieResolvedBones = sample(0).bones;
    const leg: number = distance(joint(entry, "leftUpperLeg"), joint(entry, "leftFoot"));
    assert.ok(joint(sample(at(plan, "raise1")).bones, "leftFoot").y > leg / 2, "the ankles rise above half the leg");
    assert.ok(joint(sample(at(plan, "lower1")).bones, "leftFoot").y < 0.2, "the ankles come down");
  });

  test("A glute bridge lifts the hips off the mat", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.gluteBridge(context));
    const sample = sampler(body, context, plan);
    const lying: number = joint(sample(at(plan, "lying")).bones, "hips").y;
    assert.ok(joint(sample(at(plan, "bridge1")).bones, "hips").y - lying > 0.12, "the hips rise more than 12 cm");
  });

  test("A Russian twist turns the shoulders each way", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.russianTwist(context));
    const sample = sampler(body, context, plan);
    // The z of the left shoulder less the right's: a turn moves one shoulder ahead.
    const turn = (b: IAutoMovieResolvedBones): number => joint(b, "leftUpperArm").z - joint(b, "rightUpperArm").z;
    const left: number = turn(sample(at(plan, "left1")).bones);
    const right: number = turn(sample(at(plan, "right1")).bones);
    assert.ok(Math.sign(left) !== Math.sign(right) && Math.min(Math.abs(left), Math.abs(right)) > 0.05, `the shoulders turn each way: ${left}, ${right}`);
  });

  test("A bird dog reaches one arm ahead and the other leg back", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.birdDog(context));
    const reach: IAutoMovieResolvedBones = sampler(body, context, plan)(at(plan, "reachRight1")).bones;
    assert.ok(joint(reach, "rightHand").z > joint(reach, "head").z, `the right wrist reaches ahead of the head: ${JSON.stringify(joint(reach, "rightHand"))} against ${JSON.stringify(joint(reach, "head"))}`);
    assert.ok(nclose(joint(reach, "leftFoot").y, joint(reach, "hips").y, 0.15), "the left ankle lifts to the hips' height");
  });

  test("A mountain climber drives a knee toward the chest", async () => {
    const { body, context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1 });
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.mountainClimber(context));
    const drive: IAutoMovieResolvedBones = sampler(body, context, plan)(at(plan, "left1")).bones;
    assert.ok(joint(drive, "leftLowerLeg").z - joint(drive, "rightLowerLeg").z > 0.2, "the left knee is driven ahead");
  });

  test("A negative hold is refused", async () => {
    const { context } = await standing<AutoMovieMotionHumanMat.ISet>({ count: 1, hold: -1 });
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.crunch(context));
    assert.deepEqual([refused?.kind, refused?.path], ["parameter", "hold"]);
  });
});

/** The top of the bench prop, a set's raised surface. */
const BENCH: IAutoMovieMotionTargetProp = { kind: "prop", subject: "bench", point: "top" };

/** A bench whose top is 0.45 m high and `z` metres ahead of the performer, facing up. */
function bench(z: number): IAutoMovieMotionHumanProp {
  return {
    subject: "bench",
    frame: { position: { x: 0, y: 0, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: { top: { point: { x: 0, y: 0.45, z: 0 }, normal: { x: 0, y: 1, z: 0 } } },
  };
}

/**
 * @evidence contracts/development/common.md#meaningful-documentation The bench supports the back across both repetitions, the hips rise at the authored cues and the performer stands after the release.
 * @evidence contracts/development/testing.md#behavioral-verification The public hip thrust template is prepared from standing with a bench edge behind the performer.
 * @evidence contracts/development/testing.md#independent-expectations The authored duration separates the extension and return cues, the two feet and back are supported through the work, and the hips are higher at extension.
 */
test("hip thrust repeats on the bench with both feet bearing", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: AutoMovieMotionHumanMat.IHipThrust = {
    on: BENCH, count: 2, enter: 1.5, rise: 1, lower: 1.25, recover: 1.5, loweredAngle: 35,
  };
  const context = motionActionContext(body, params, { props: [bench(-0.6)] });
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.hipThrust(context));
  const ready: number = at(motion, "benchOn");
  const first: number = at(motion, "thrust1");
  const lowered: number = at(motion, "lower1");
  const last: number = at(motion, "thrust2");
  assert.ok(nclose(first - ready, params.rise, SECONDS));
  assert.ok(nclose(lowered - first, params.lower, SECONDS));
  assert.ok(nclose(last - lowered, params.rise, SECONDS));
  assert.equal(motion.decisive, "thrust2");
  assert.equal(motion.ends?.kind, "standing");
  for (const part of ["back", "leftFoot", "rightFoot"]) {
    assert.ok(motion.contacts.some((window) => window.part === part &&
      window.start * motion.end <= ready + SECONDS && window.end * motion.end >= last - SECONDS));
  }
  const shown = sampler(body, context, motion);
  assert.ok(joint(shown(first).bones, "hips").y > joint(shown(ready).bones, "hips").y);
  const declined: ReturnType<typeof AutoMovieMotionHumanMat.hipThrust> = AutoMovieMotionHumanMat.hipThrust({
    ...context, params: { ...params, loweredAngle: 0 },
  });
  assert.ok(!declined.success);
  assert.equal(declined.value, null);
  assert.equal(declined.errors[0]?.axis, "loweredAngle");
  assert.equal(declined.errors[0]?.location?.subject, context.subject);
});

/**
 * Pin the push-up variants' and the side plank's cue sequences.
 *
 * Scenarios:
 *
 * 1. A wide set and a pike set from standing go down at `palms` and `plank`
 *    and stand at `stood`; the pike set first raises its hips at `piked`,
 *    lowers and presses each repetition, and comes back to the front
 *    support at `rested` before standing.
 * 2. An incline set bends onto its palms on the surface ahead at `palms`,
 *    steps back at `stepBack` and `plank`, and ends stepping in at
 *    `upright` and standing; a decline set crouches at `palms`, steps back
 *    into the front support on the floor at `stepBack` and `floorPlank`,
 *    lifts the feet onto the surface 1 m behind the entry, over the toes, at
 *    `footUp` and `plank`, and ends standing.
 * 3. A side plank goes into the front support, turns onto the bearing hand
 *    at `sided`, holds to `held` for its authored seconds, comes back down
 *    at `plank` and stands; the free hand bears again from `plank`.
 * 4. An incline or decline set without `on`, a floor variant with `on`, and
 *    a zero side-plank hold refuse on their parameters.
 * 5. A sun salutation from standing raises the arms at `raised`, goes down at
 *    `palms` and `plank`, flows through `lowered`, `upward` and `downward`,
 *    holds the downward dog for its authored seconds to `downwardHeld`,
 *    steps in at `stepIn` and `folded`, and rises at `reached` and `stood`;
 *    one that stays ends at the downward dog's hold, and a negative hold
 *    refuses on its parameter.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the cue order each variant publishes and the refusals on its surface and hold.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public pushUp and sidePlank templates from a standing entry and reads only the published cues, contacts and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The cue orders follow from the stances each variant names in its documentation; the hold spans the authored seconds since the planner moves into a stance over its stated duration.
 */
describe("exercise mat template plan variants", () => {
  test("Each push-up variant publishes its descent, repetitions and rise in order", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cases: readonly [AutoMovieMotionHumanMat.IPushUp, readonly string[], readonly IAutoMovieMotionHumanProp[]][] = [
      [{ count: 2, variant: "wide" }, ["palms", "plank", "bottom1", "top1", "bottom2", "top2", "stood"], []],
      [{ count: 1, variant: "pike" }, ["palms", "plank", "piked", "bottom1", "top1", "rested", "stood"], []],
      [{ count: 1, variant: "incline", on: BENCH }, ["palms", "stepBack", "plank", "bottom1", "top1", "stepIn", "upright", "stood"], [bench(0.9)]],
      [{ count: 1, variant: "decline", on: BENCH }, ["palms", "stepBack", "floorPlank", "footUp", "plank", "bottom1", "top1", "stepIn", "crouched", "stood"], [bench(-1)]],
    ];
    for (const [params, cues, props] of cases) {
      const set: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.pushUp(
        motionActionContext(body, params, { props }),
      ));
      const times: number[] = cues.map((name: string): number => at(set, name));
      for (const [index, name] of cues.entries())
        assert.ok(times[index]! >= 0, `${params.variant} publishes ${name}`);
      for (let i: number = 1; i < times.length; i++)
        assert.ok(times[i]! > times[i - 1]!, `${params.variant}: ${cues[i]} follows ${cues[i - 1]}`);
    }
  });

  test("A side plank turns onto one hand, holds its seconds and comes back down", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    for (const side of ["left", "right"] as const) {
      const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.sidePlank(
        motionActionContext(body, { hold: 2, side }),
      ));
      const cues: number[] = ["plank", "sided", "held", "stood"].map((name) => at(plan, name));
      assert.ok(cues.every((t: number, i: number) => t >= 0 && (i === 0 || t > cues[i - 1]!)), `${side}: ${cues.join(", ")}`);
      // The planner moves into the held stance over the authored hold.
      assert.ok(at(plan, "held") - at(plan, "sided") >= 2 - SECONDS, `${side} holds two seconds`);
      const free: "leftHand" | "rightHand" = side === "left" ? "rightHand" : "leftHand";
      assert.ok(
        plan.contacts.some(({ part, start }) => part === free && start > 0),
        `the ${free} bears again after the hold`,
      );
    }
  });

  test("Surfaces and holds refuse where the variant does not take them", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cases: readonly [AutoMovieMotionHumanMat.IPushUp, string][] = [
      [{ count: 1, variant: "incline" }, "on"],
      [{ count: 1, variant: "decline" }, "on"],
      [{ count: 1, variant: "wide", on: BENCH }, "on"],
      [{ count: 1, on: BENCH }, "on"],
    ];
    for (const [params, axis] of cases) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.pushUp(motionActionContext(body, params)));
      assert.deepStrictEqual([refusal?.kind, refusal?.path], ["parameter", axis], `${params.variant ?? "standard"} refuses on ${axis}`);
    }
    const hold: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.sidePlank(motionActionContext(body, { hold: 0 })));
    assert.deepStrictEqual([hold?.kind, hold?.path], ["parameter", "hold"], "a zero side-plank hold refuses");
  });

  test("A sun salutation flows down through the dogs and rises again", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const round: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.sunSalutation(
      motionActionContext<AutoMovieMotionHumanMat.ISunSalutation>(body, { hold: 2 }),
    ));
    const cues: readonly string[] = ["raised", "palms", "plank", "lowered", "upward", "downward", "downwardHeld", "stepIn", "folded", "reached", "stood"];
    const times: number[] = cues.map((name: string): number => at(round, name));
    for (const [index, name] of cues.entries())
      assert.ok(times[index]! >= 0, `the round publishes ${name}`);
    for (let i: number = 1; i < times.length; i++)
      assert.ok(times[i]! > times[i - 1]!, `${cues[i]} follows ${cues[i - 1]}`);
    // The planner moves into the held stance over the authored hold.
    assert.ok(at(round, "downwardHeld") - at(round, "downward") >= 2 - SECONDS, "the downward dog holds two seconds");
    const stayed: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.sunSalutation(
      motionActionContext<AutoMovieMotionHumanMat.ISunSalutation>(body, { stay: true }),
    ));
    assert.ok(at(stayed, "downward") >= 0, "a round that stays reaches the downward dog");
    assert.ok(
      stayed.events.every(({ name }) => name !== "stepIn" && name !== "stood"),
      "a round that stays does not step in or stand",
    );
    const negative: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanMat.sunSalutation(motionActionContext(body, { hold: -1 })));
    assert.deepStrictEqual([negative?.kind, negative?.path], ["parameter", "hold"], "a negative hold refuses");
  });
});
