import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import { createHumanPostureCurve } from "../posture-curves/createHumanPostureCurve";
import { humanPostureRawEligible } from "../posture-curves/humanPostureRawEligible";
import { humanPostureRawFree } from "./humanPostureRawFree";
import { prepareHumanPostureRawTranslated } from "./prepareHumanPostureRawTranslated";

/** World coordinates stay below 3 m across one subtraction and one addition. */
const TRANSLATION_ROUNDING: number = 6 * Number.EPSILON;

/** A free leg goal. */
function leg(x: number): IAutoMovieHumanLimbGoal {
  return { point: { x, y: 0.1, z: 0 }, bend: { x, y: 0.5, z: 0.4 } };
}

/** A posture with free legs and a turn. */
const POSTURE: IAutoMovieMotionHumanPosture = {
  root: { x: 0, y: 0.9, z: 0 },
  yaw: 0,
  pitch: 0,
  roll: 0,
  joints: { spine: [5, 0, 0] },
  limbs: { leftLeg: leg(0.1), rightLeg: leg(-0.1) },
  rotation: { about: { x: 0, y: 1, z: 0 }, turn: { x: 0, y: 0, z: 0, w: 1 } },
};

/*
 * `HumanPostureRaw` is the raw domain a posture may be moved in without a
 * solve: `eligible` holds for a posture with no digit goals and only free leg
 * goals, a goal being free when it sets none of the contexts that ask for an
 * ordinary solve (plant, contact, reference, attachment and the rest);
 * `translated` moves the root to a place and every goal in the world, and the
 * whole-body turn's centre, by the same displacement, a goal riding a bone left
 * as it is, the source untouched. `createHumanPostureCurve` is a constant curve
 * whose every read is its one immutable record.
 *
 * Scenarios:
 *
 * 1. Free legs are eligible; a planted leg, an arm goal or a digit goal is not;
 *    each of the twelve solving contexts makes a goal not free.
 * 2. Moved to (1, 0.9, 2), the legs' points and bends and the turn's centre move
 *    by (1, 0, 2), the joints stay, and the source is unchanged.
 * 3. A leg goal or a digit goal riding a bone is not moved; a world digit goal
 *    is.
 * 4. Two limb keys sharing one goal retain that one goal and translate it once.
 * 5. A constant curve returns its one immutable record at every read.
 * 6. A world arm goal with a family of goals (whose readers are functions)
 *    moves with its family: the family's goal at any values moves by the same
 *    displacement, and the family keeps its key and is told the choice.
 */
test("translates the raw domain's root and world goals and leaves attached goals", async () => {
  // 1. Eligibility.
  assert.ok(humanPostureRawEligible(POSTURE) &&
      !humanPostureRawEligible({
        ...POSTURE,
        limbs: { leftLeg: { ...leg(0.1), planted: true } },
      }) &&
      !humanPostureRawEligible({ ...POSTURE, limbs: { leftArm: leg(0.3) } }) &&
      !humanPostureRawEligible({ ...POSTURE, digits: {} }), "free legs only");
  const contexts: Partial<IAutoMovieHumanLimbGoal>[] = [
    { elbow: "placed" },
    { planted: false },
    { contact: { x: 0, y: 0, z: 0 } },
    { limits: [] },
    { on: "hips" },
    { reference: { upper: [0, 0, 0], lower: [0, 0, 0] } },
    { seed: { branch: 0, swivel: 0 } },
    { clear: [] },
    { clearExternal: [] },
    { rests: [] },
    { restsOwn: [] },
    { clearanceOn: { clear: [], rests: [] } },
  ];
  assert.ok(humanPostureRawFree(leg(0)) &&
      contexts.every(
        (context: Partial<IAutoMovieHumanLimbGoal>): boolean =>
          !humanPostureRawFree({ ...leg(0), ...context }),
      ), "every solving context makes a goal not free");

  // 2. Translated.
  const moved: IAutoMovieMotionHumanPosture = prepareHumanPostureRawTranslated(
    POSTURE,
  )({
    x: 1,
    y: 0.9,
    z: 2,
  });
  assert.ok(vclose(moved.root, { x: 1, y: 0.9, z: 2 }, 0) &&
      vclose(
        moved.limbs.leftLeg!.point,
        { x: 1.1, y: 0.1, z: 2 },
        TRANSLATION_ROUNDING,
      ) &&
      vclose(
        moved.limbs.rightLeg!.bend,
        { x: 0.9, y: 0.5, z: 2.4 },
        TRANSLATION_ROUNDING,
      ) &&
      vclose(
        moved.rotation!.about,
        { x: 1, y: 1, z: 2 },
        TRANSLATION_ROUNDING,
      ) &&
      moved.joints.spine![0] === 5 &&
      POSTURE.limbs.leftLeg!.point.x === 0.1 &&
      POSTURE.root.x === 0, "every world goal and the turn moved with the root");

  // 3. A goal on a bone.
  const riding: IAutoMovieMotionHumanPosture = prepareHumanPostureRawTranslated(
    {
      ...POSTURE,
      limbs: { leftLeg: { ...leg(0.1), on: "hips" } },
      digits: {
        leftIndex: { point: { x: 0.3, y: 1, z: 0.2 }, surface: "tip" },
        leftThumb: {
          point: { x: 0.3, y: 1, z: 0.2 },
          surface: "pad",
          on: "hips",
        },
      },
    },
  )({ x: 1, y: 0.9, z: 2 });
  assert.ok(vclose(riding.limbs.leftLeg!.point, { x: 0.1, y: 0.1, z: 0 }, 0) &&
      vclose(
        riding.digits!.leftIndex!.point,
        { x: 1.3, y: 1, z: 2.2 },
        TRANSLATION_ROUNDING,
      ) &&
      vclose(riding.digits!.leftThumb!.point, { x: 0.3, y: 1, z: 0.2 }, 0), "a goal on a bone stays, a world digit goal moves");

  // 4. An aliased goal.
  const shared: IAutoMovieHumanLimbGoal = leg(0.25);
  const aliased: IAutoMovieMotionHumanPosture =
    prepareHumanPostureRawTranslated({
      ...POSTURE,
      limbs: { leftLeg: shared, rightLeg: shared },
    })({ x: 1, y: 0.9, z: 2 });
  assert.ok(aliased.limbs.leftLeg === aliased.limbs.rightLeg &&
      vclose(
        aliased.limbs.leftLeg!.point,
        { x: 1.25, y: 0.1, z: 2 },
        TRANSLATION_ROUNDING,
      ), "a shared world goal moves exactly once");

  // 5. A constant curve reads its one immutable record at every second, so
  // a posture whose goals carry functions serves — a deep clone cannot carry
  // them.
  const source: IAutoMovieMotionHumanPosture = structuredClone(POSTURE);
  const curve: (seconds: number) => IAutoMovieMotionHumanPosture =
    createHumanPostureCurve(source);
  assert.ok(curve(0) === source && curve(1) === source, "one immutable record at every read");

  // 6. A goal family.
  const chosen: (readonly number[])[] = [];
  const reach = (x: number): IAutoMovieHumanLimbGoal => ({
    point: { x, y: 1.2, z: 0.4 },
    bend: { x, y: 0.9, z: 0.2 },
  });
  const family: IAutoMovieHumanLimbGoal.IValueFamily = {
    key: "grip",
    axes: [{ from: 0, to: 1, resolution: 0.01, unit: "" }],
    choose: (values: readonly number[]): void => {
      chosen.push(values);
    },
    at: (values: readonly number[]): IAutoMovieHumanLimbGoal =>
      reach(0.3 + values[0]!),
  };
  const holding: IAutoMovieMotionHumanPosture = prepareHumanPostureRawTranslated({
    ...POSTURE,
    limbs: { ...POSTURE.limbs, rightArm: { ...reach(0.3), family } },
  })({ x: 1, y: 0.9, z: 2 });
  const carried: IAutoMovieHumanLimbGoal.IFamily | undefined =
    holding.limbs.rightArm!.family;
  assert.ok(carried !== undefined && "at" in carried && carried.key === "grip", "the moved goal keeps its family");
  assert.ok(vclose(holding.limbs.rightArm!.point, { x: 1.3, y: 1.2, z: 2.4 }, TRANSLATION_ROUNDING) &&
      vclose(carried.at([0.5]).point, { x: 1.8, y: 1.2, z: 2.4 }, TRANSLATION_ROUNDING) &&
      vclose(carried.at([0.5]).bend, { x: 1.8, y: 0.9, z: 2.2 }, TRANSLATION_ROUNDING), "the family's goals move with the goal");
  (carried as IAutoMovieHumanLimbGoal.IValueFamily).choose([0.5]);
  assert.deepEqual(chosen, [[0.5]], "the source family is told the choice");
});
