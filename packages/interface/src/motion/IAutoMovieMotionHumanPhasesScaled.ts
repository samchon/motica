/**
 * A phase whose length scales with the performer's size by dynamic
 * similarity: `seconds × sqrt(measure / reference)`, so a larger body moves
 * slower in the same proportion (Froude scaling, Alexander 1984).
 */
export interface IAutoMovieMotionHumanPhasesScaled {
  /** The variant's tag. */
  type: "scaled";

  /** The length at the reference size, seconds, 0 or more. */
  duration: number;

  /**
   * The body measure that scales it; `legLength` is the thigh and the shank,
   * hip joint to ankle.
   */
  by: "hipHeight" | "legLength" | "stature";

  /**
   * The measure's reference value, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  reference: number;
}
