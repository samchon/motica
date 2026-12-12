import type { IAutoMovieConstraintViolation } from "./IAutoMovieConstraintViolation";
import type { IAutoMoviePlacedContinuityMotionDelta } from "./IAutoMoviePlacedContinuityMotionDelta";

/** Findings and available measurements for an evaluated requirement. */
export interface IAutoMoviePlacedContinuityResultChecked {
  /** The requirement was checked. */
  readonly type: "checked";

  /** Finds malformed required facts or a known expectation violation. */
  readonly violations: readonly IAutoMovieConstraintViolation[];

  /**
   * Available on valid continuous endpoint pairs, including those with no
   * supplied limits.
   */
  readonly motion?: IAutoMoviePlacedContinuityMotionDelta;
}
