import type { IAutoMovieConstraintViolation } from "./IAutoMovieConstraintViolation";

/** A measured grip contact. */
export interface IAutoMoviePlacedContactCheckedGripResult {
  /** The contact was measured. */
  readonly type: "measured";

  /** A grip contact. */
  readonly kind: "grip";

  /** Position separation from the expected offset, metres. */
  readonly distance: number;

  /** Shortest orientation separation in radians. */
  readonly angle: number;

  /** Findings for exceeded limits. Empty when both limits pass. */
  readonly violations: readonly IAutoMovieConstraintViolation[];
}
