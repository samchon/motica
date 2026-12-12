import type { AutoMovieClinicalAxis } from "../pose/AutoMovieClinicalAxis";

/**
 * One share of a source bone's angle a helper adds on one of its axes, chosen
 * by the sign of the source angle: the helper adds `positive` times a positive
 * source angle, or `negative` times a negative one.
 */
export interface IAutoMovieHelperFollowTerm {
  /** The source bone's clinical axis read. */
  from: AutoMovieClinicalAxis;

  /** The helper's clinical axis the share is added to. */
  to: AutoMovieClinicalAxis;

  /** Finite share of a positive source angle. */
  positive: number;

  /** Finite share of a negative source angle. */
  negative: number;
}
