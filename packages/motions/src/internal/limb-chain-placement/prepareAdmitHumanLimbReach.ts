import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanLimb,
  AutoMovieHumanoidBone,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMoviePlantChain,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { humanLimbChain } from "./humanLimbChain";
import { prepareHumanLimbGoalWorld } from "./prepareHumanLimbGoalWorld";

/**
 * Admit an exact goal (`IAutoMovieHumanLimbGoal.reach`) only within the
 * limb's reach: its end-joint point no farther from the limb's root joint
 * (shoulder or hip), as the pose before the fit places it, than the limb's
 * two segments reach, plus `REACH_TOLERANCE`. A goal attached to a bone is
 * read in the world first (`prepareHumanLimbGoalWorld`). A goal that reaches
 * `"toward"` (the default) is admitted as it is: the limb stops short of it.
 * Parameter body: The performer's body.
 * Parameter limb: The limb.
 * Returns: The admission, at the pose before the fit, of a goal, which it gives
 * back unchanged.
 * A `reach` refusal on `<limb>.point` whose value is the shortfall,
 * millimetres.
 */
export function prepareAdmitHumanLimbReach(
  body: IAutoMovieMotionHumanBody,
  limb: AutoMovieHumanLimb,
): (
  pose: IAutoMoviePose,
  goal: IAutoMovieHumanLimbGoal,
  filmTime?: number,
) => IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
  const chain: IAutoMoviePlantChain = humanLimbChain(limb);
  const demanded: readonly AutoMovieHumanoidBone[] = [
    chain.upper,
    chain.lower,
    chain.effector,
  ];
  const upper: number = AutoMovieEngineBoneIndex[chain.upper];
  const lower: number = AutoMovieEngineBoneIndex[chain.lower];
  const effector: number = AutoMovieEngineBoneIndex[chain.effector];
  const world: ReturnType<typeof prepareHumanLimbGoalWorld> =
    prepareHumanLimbGoalWorld(body, limb);
  const read: ReturnType<typeof preparePoseBones> = preparePoseBones(
    body,
    demanded,
  );
  return (
    pose: IAutoMoviePose,
    goal: IAutoMovieHumanLimbGoal,
    filmTime?: number,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> => {
    if (goal.reach !== "exact") return { success: true, value: goal };
    const bones: ReturnType<typeof read> =
    goal.on === undefined || demanded.includes(goal.on)
      ? read(pose)
      : preparePoseBones(body, [...demanded, goal.on])(pose);
    const root: IAutoMovieVector3 = bones[upper]!.worldPosition;
    const middle: IAutoMovieVector3 = bones[lower]!.worldPosition;
    const end: IAutoMovieVector3 = bones[effector]!.worldPosition;
    const length: number =
    AutoMovieEngineVector3.distance(root, middle) +
    AutoMovieEngineVector3.distance(middle, end);
    const point: IAutoMovieVector3 = world(pose, goal, () => bones).point;
    const distance: number = AutoMovieEngineVector3.distance(root, point);
    if (distance <= length + ADMIT_HUMAN_LIMB_GOAL_REACH_TOLERANCE)
      return { success: true, value: goal };
    const short: number = (distance - length) * 1000;
    return {
      success: false,
      value: null,
      errors: [toHumanMotionError({
        kind: "reach",
        axis: `${limb}.point`,
        value: short,
        feasible: { kind: "range", minimum: 0, maximum: length, unit: "m" },
        reason: `the ${limb}'s exact goal lies ${short.toFixed(1)} mm past its reach: ${distance.toFixed(3)} m from its root joint, which its segments reach ${length.toFixed(3)} m from`,
        fix: "bring the goal within the limb's reach, or let the limb reach toward it",
      }, filmTime, point)],
    };
  };
}

/**
 * How far past the limb's reach an exact goal may lie before it is refused,
 * metres: the millimetre the fit and the planner read positions to.
 */
const ADMIT_HUMAN_LIMB_GOAL_REACH_TOLERANCE: number = 0.001;
