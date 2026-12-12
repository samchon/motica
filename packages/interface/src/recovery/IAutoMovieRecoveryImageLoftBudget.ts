/**
 * Atlas tessellation controls supplied with an elliptic image recipe. The
 * compiler admits the tolerance and both counts before storing them for later
 * realization.
 */
export interface IAutoMovieRecoveryImageLoftBudget {
  /**
   * Positive finite atlas-to-triangle tolerance in metres.
   *
   * @exclusiveMinimum 0
   */
  tolerance: number;

  /**
   * Positive safe integer cap on tessellation cells for atlas realization.
   *
   * @exclusiveMinimum 0
   * @type int64
   * @maximum 9007199254740991
   */
  maxCells: number;

  /**
   * Safe integer cap of at least three generated vertices for atlas
   * realization.
   *
   * @minimum 3
   * @type int64
   * @maximum 9007199254740991
   */
  maxVertices: number;
}
