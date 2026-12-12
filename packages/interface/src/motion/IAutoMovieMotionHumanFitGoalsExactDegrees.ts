/** One exact included angle. */
export interface IAutoMovieMotionHumanFitGoalsExactDegrees {
  /** Discriminant of the exact angle. */
  type: "exact";

  /**
   * The desired included angle, degrees in (0, 180).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 180
   */
  value: number;

  /** Never present: an exact angle has no lower bound. */
  minimum?: never;

  /** Never present: an exact angle has no upper bound. */
  maximum?: never;
}
