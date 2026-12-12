/**
 * Seconds at an even rate over `[from, to)`, each moved to the nearest frame
 * of the subject's grid.
 */
export interface IAutoMovieCaptureSamplingEven {
  /** Samples at an even rate. */
  kind: "even";
  /** First second, inclusive, zero or more. */
  from: number;
  /** End second, exclusive, or null for the subject's end. */
  to: number | null;
  /**
   * Stills per second, positive.
   *
   * @exclusiveMinimum 0
   */
  rate: number;
}
