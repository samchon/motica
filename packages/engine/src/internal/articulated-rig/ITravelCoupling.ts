import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

/*
 * A coupling by its leader's place.
 */
export interface ITravelCoupling {
  leader: number;
  apply: (leader: number) => number;

  /**
   * The leader's value from the follower's; null for a one-way coupling.
   */
  invert: ((follower: number) => IAutoMovieResult<number, IAutoMovieConstraintError, null>) | null;
}
