import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanBendArmPreset } from "./IHumanBendArmPreset";
import type { IHumanBendFixed as IFixed } from "./IHumanBendFixed";
import type { IHumanBendGoal as IGoal } from "./IHumanBendGoal";
import type { IHumanBendPlaced as IPlaced } from "./IHumanBendPlaced";
import {
  prepareHumanBendStrainSolver,
} from "./prepareHumanBendStrainSolver";

/**
 * Prepare a single posture for several candidate wrist goals.
 *
 * Share the shoulder chain and placed collision profile. Read each wrist
 * position and optional hand rotation when requested.
 */
export function prepareHumanBendSolveAt(
  props: IFixed,
  preparePreset: IHumanBendArmPreset,
): (placed: IPlaced) => (goal: IGoal) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const solve: ReturnType<typeof prepareHumanBendStrainSolver> = prepareHumanBendStrainSolver(
    props,
    preparePreset,
  );
  return (placed: IPlaced) => solve(placed, true);
}
