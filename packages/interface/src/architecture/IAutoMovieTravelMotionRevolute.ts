import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * A hinge: the member turns about an axis through a pivot.
 *
 * A positive value turns counter-clockwise when viewed from the tip of the
 * axis looking back at the pivot, the right-hand rule.
 */
export interface IAutoMovieTravelMotionRevolute {
  /** Selects the hinge joint. */
  kind: "revolute";

  /**
   * Finite non-zero turn axis in the moving element's own local frame; only
   * its direction matters, because the engine normalizes it.
   */
  axis: IAutoMovieVector3;

  /** Finite point on that axis, in the same local frame, that stays fixed. */
  pivot: IAutoMovieVector3;

  /**
   * Lowest travel in radians; finite and at most `0`, the rest value.
   *
   * @maximum 0
   */
  min: number;

  /**
   * Highest travel in radians; at least zero, greater than `min`, and at most
   * `2 * Math.PI + 1e-6` above it under the shared full-turn admission
   * slack.
   */
  max: number;
}
