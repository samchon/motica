/**
 * The admission threshold and work budget of `refineQuadraticProgram`.
 *
 * The threshold is compared, unchanged, with the largest original row
 * violation, the stationarity residual and the complementarity residual, each
 * in the caller's row and objective units. Meeting it is numerical convergence
 * only; the caller still checks the geometry the variables describe.
 */
export interface IAutoMovieQuadraticRefinementOptions {
  /**
   * Admission threshold for every residual; positive and finite.
   *
   * @exclusiveMinimum 0
   */
  tolerance: number;

  /**
   * Polishing steps allowed, dual sweeps or working solves; a non-negative safe
   * integer, where 0 returns the native solution unpolished.
   *
   * @type int64
   * @minimum 0
   * @maximum 9007199254740991
   */
  maximumRefinements: number;
}
