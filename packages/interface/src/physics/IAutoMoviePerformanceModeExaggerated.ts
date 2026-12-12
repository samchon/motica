/** The `kind: "exaggerated"` variant of `IAutoMoviePerformanceMode`. */
export interface IAutoMoviePerformanceModeExaggerated {
  /** Solver behavior with reviewed departures. */
  kind: "exaggerated";
  /**
   * Positive multiplier on incoming impulses.
   *
   * @exclusiveMinimum 0
   */
  impulse: number;
  /**
   * Nonnegative multiplier on gravity.
   *
   * @minimum 0
   */
  gravity: number;
  /**
   * Positive multiplier on contact compliance.
   *
   * @exclusiveMinimum 0
   */
  compliance: number;
  /** Screenplay/settings reason for the departure. */
  reason: string;
}
