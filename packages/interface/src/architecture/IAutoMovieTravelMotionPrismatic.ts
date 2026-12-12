import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A slide: the member travels along an axis without turning. */
export interface IAutoMovieTravelMotionPrismatic {
  /** Selects the slide joint. */
  kind: "prismatic";

  /**
   * Finite non-zero travel axis in the moving element's own local frame; only
   * its direction matters, because the engine normalizes it.
   */
  axis: IAutoMovieVector3;

  /**
   * Lowest travel in metres along the unit axis; finite and at most `0`.
   *
   * @maximum 0
   */
  min: number;

  /**
   * Highest travel in metres along the unit axis; finite, at least `0`, and
   * strictly greater than `min`.
   *
   * @minimum 0
   */
  max: number;
}
