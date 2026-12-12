import { AutoMovieArchetypeBox, AutoMovieArchetypeCookingPot } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieComposition,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBone,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
} from "../index";
import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareHumanColliderPlacement } from "../internal/collider-placement/prepareHumanColliderPlacement";
import { panToss } from "../internal/tasks/panToss";
import { assertTakeClean } from "../internal/test/motions/authoring/assertTakeClean";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";

const ANGLE_ROUNDING: number = 1e-9;

const ENTRY_STEP: number = AutoMovieMotionHumanPerformance.STEP;

const GRIP_ATTITUDE: number =
  (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180;

/* The right holding arm's own segments: the upper arm, forearm, hand and digits. */
const HOLDING: RegExp =
  /^right(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/;

/* Read the deepest placed body shape against the opening world floor, Y = 0. */
function assertOpeningFloor(
  subject: string,
  placed: readonly IAutoMovieMotionHumanColliders.IPlaced[],
): void {
  let lowest: number = Infinity;
  for (const { pose, shapes } of placed)
    for (const shape of shapes)
      lowest = Math.min(
        lowest,
        AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest(shape)(pose),
      );
  assert.ok(Math.abs(lowest) <= AutoMovieEngineFilmTolerance.SELF, `${subject}'s opening body stays within the floor tolerance`);
}

/* Read the prop in its displayed holding hand's local frame at film seconds. */
function assertOpeningGrip(
  performance: AutoMovieMotionHumanPerformance,
  segment: IAutoMovieMotionHumanSegment,
  prop: string,
  side: AutoMovieHumanSide,
  times: readonly number[],
): void {
  const { subject } = segment.context;
  assert.deepStrictEqual(segment.context.entry.holds[side], prop, `${side} hand enters holding ${prop}`);
  const hand = `${side}Hand` as const;
  const bones = performance.preparePerformer(subject).prepareBones([hand]);
  const propAt = performance.prop(prop);
  function relative(t: number): IAutoMovieRigidTransform {
    const wrist: IAutoMovieResolvedBone = bones(
      t,
    )[AutoMovieEngineBoneIndex[hand]]!;
    return AutoMovieEngineRigidTransform.prepareRelative({
      position: wrist.worldPosition,
      rotation: wrist.worldRotation,
    })(propAt(t));
  }
  const initial: IAutoMovieRigidTransform = relative(0);
  for (const time of new Set([ENTRY_STEP, ...times]))
    if (time > 0) {
      const shown: IAutoMovieRigidTransform = relative(time);
      assert.ok(AutoMovieEngineVector3.distance(shown.position, initial.position) <=
          AutoMovieEngineFilmTolerance.SITE &&
          AutoMovieEngineQuaternion.angle(shown.rotation, initial.rotation) <=
            GRIP_ATTITUDE, `${prop} keeps its opening grip at ${time} s`);
    }
}

/* One performer at the origin facing +Z with one initially held prop. */
function perform(
  body: IAutoMovieMotionHumanBody,
  subject: string,
  prop: IAutoMovieMotionHumanProp,
  composition: IAutoMovieComposition,
): AutoMovieMotionHumanPerformance {
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "initial-hold",
    performers: [
      {
        subject,
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ],
    props: [prop],
    composition,
  });
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  return result.value;
}

/**
 * A stock prop initially held by a production's actor retains its grip as the
 * first action takes over. The pan toss is a supplied motion fixture.
 *
 * Scenarios:
 *
 * 1. A right-handed saucepan carry starts with a flexed elbow and the relaxed
 *    upper arm's flexion and twist. Abduction clears the forearm and hand.
 * 2. Two pan tosses keep the opening grip at their events and pass the audit.
 * 3. A left-handed carton carry keeps its grip into set-down and passes the audit.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the opening posture, two tosses and left-hand set-down.
 * @evidence contracts/development/testing.md#behavioral-verification Plays both templates from initial holds and reads the placed entry, displayed bones, prop frames and 24 Hz take verdicts.
 * @evidence contracts/development/testing.md#independent-expectations The carry default and relaxed joint angles set the entry. Convex separation must be nonnegative and the world floor is at Y = 0. A rigid grip preserves the hand-local prop transform within the engine's film bounds.
 */
test("guards the initial carry pose and the two full takes that use it", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const relaxed: IAutoMovieMotionHumanBody["relaxed"] = body.relaxed;
    const carry = AutoMovieMotionHumanDefaults.ENTRIES["carry.elbow"].value;
    const elbow: number = typeof carry === "number" ? carry : NaN;

    // 1. The carrying posture.
    const pan: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "pan",
        requireArchetypeFixture(AutoMovieArchetypeCookingPot.create({ kind: "saucepan" })),
        { type: "floor", at: { x: 0, y: 0.9, z: 0.45 }, yaw: 0 },
      ),
      held: { subject: "cook", side: "right", site: "handle" },
    };
    const tossed: AutoMovieMotionHumanPerformance = perform(
      body,
      "cook",
      pan,
      AutoMovieMotionHumanChain.subject("cook").play({
        name: "panToss",
        template: panToss,
        params: { prop: "pan", tosses: 2 },
      }).node,
    );
    const toss: IAutoMovieMotionHumanSegment = tossed.segments("cook")[0]!;
    const { joints: entry } = toss.context.entry.posture;
    const upper: readonly [number, number, number] = entry.rightUpperArm!;
    const rest: readonly [number, number, number] = relaxed.rightUpperArm!;
    const lower: readonly [number, number, number] = entry.rightLowerArm!;
    const free: readonly [number, number, number] = entry.leftUpperArm!;
    assert.ok(nclose(upper[0], rest[0], ANGLE_ROUNDING) &&
        nclose(upper[2], rest[2], ANGLE_ROUNDING) &&
        nclose(lower[0], elbow, ANGLE_ROUNDING) &&
        nclose(lower[1], 0, ANGLE_ROUNDING) &&
        nclose(lower[2], 0, ANGLE_ROUNDING) &&
        free.every((angle, axis) =>
          nclose(angle, relaxed.leftUpperArm![axis]!, ANGLE_ROUNDING),
        ), "the holding upper arm keeps the relaxed flexion and twist, the elbow carries");
    assert.ok(upper[1] >= rest[1], "the holding upper arm is abducted at least as far as the relaxed arm");
    const place: ReturnType<typeof prepareHumanColliderPlacement> =
      prepareHumanColliderPlacement(body);
    const placed: IAutoMovieMotionHumanColliders.IPlaced[] =
      place(tossed.bones("cook")(0));
    let least: number = Infinity;
    for (const a of placed)
      if (a.bone === "rightLowerArm" || a.bone === "rightHand")
        for (const b of placed)
          if (!HOLDING.test(b.bone) && b.bone !== "rightShoulder")
            for (const sa of a.shapes)
              for (const sb of b.shapes)
                least = Math.min(
                  least,
                  AutoMovieEnginePhysics.prepareShapePairContact(sa, sb)(
                    a.pose,
                    b.pose,
                  ).distance,
                );
    assert.ok(least >= 0 && least < Infinity, "the holding forearm and hand stand clear of the body at the start");
    assertOpeningFloor("cook", placed);

    // 2. The pan toss from it.
    assert.deepStrictEqual(toss.motion.events
        .map(({ name }) => name)
        .filter((name) => /^(push|flick|catch)/.test(name)), ["push1", "flick1", "catch1", "push2", "flick2", "catch2"], "both tosses play their push, flick and catch in order");
    assertOpeningGrip(tossed, toss, "pan", "right", [
      ...toss.motion.events.map(({ time }) => toss.offset + time),
      toss.end,
    ]);
    assertTakeClean("the pan toss from a pan held since the start", tossed);

    // 3. The carton put down.
    const carton: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "carton",
        requireArchetypeFixture(AutoMovieArchetypeBox.create({
          width: 0.43,
          height: 0.33,
          depth: 0.36,
          sideHandles: true,
        })),
        { type: "floor", at: { x: 0, y: 0.8, z: 0.45 }, yaw: 0 },
      ),
      held: { subject: "mover", side: "left", site: "left" },
    };
    const setDown: AutoMovieMotionHumanPerformance = perform(
      body,
      "mover",
      carton,
      AutoMovieMotionHumanChain.subject("mover").play(
        AutoMovieMotionHumanHandling.putDownPlaying({
          type: "world",
          prop: "carton",
          hand: "left",
          to: { x: 0.32, y: 0.86, z: 0.37 },
        }),
      ).node,
    );
    const placement: IAutoMovieMotionHumanSegment = setDown.segments("mover")[0]!;
    const placedAt: number =
      placement.offset +
      placement.motion.events.find(({ name }) => name === "placed")!.time;
    assertOpeningGrip(setDown, placement, "carton", "left", [
      placedAt / 2,
      placedAt - ENTRY_STEP,
    ]);
    assertOpeningFloor("mover", place(setDown.bones("mover")(0)));
    assertTakeClean("the carton held since the start put down", setDown);
});
