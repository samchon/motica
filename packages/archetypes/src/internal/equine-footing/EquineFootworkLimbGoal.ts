import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import type { IQuadrupedRidePoseGoal } from "../quadruped-placement/IQuadrupedRidePoseGoal";

/**
 * A hoof's goal at a film second, from its gait's goal in the body's world
 * placement.
 */
export type EquineFootworkLimbGoal = (
  t: number,
  goal: IQuadrupedRidePoseGoal,
  placement: IAutoMovieTransform,
) => IAutoMovieResult<IQuadrupedRidePoseGoal, IAutoMovieArchetypeError>;
