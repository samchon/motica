/** Finite patch and realization budgets for one local cubic-boundary chart. */

export interface IAutoMovieRecoveryEventCompilationPolicy {
  /**
   * Positive integer maximum bicubic patches.
   *
   * @exclusiveMinimum 0
   */
  maxPatches: number;

  /**
   * Positive integer maximum realization cells.
   *
   * @exclusiveMinimum 0
   */
  maxCells: number;

  /**
   * Positive integer maximum realization vertices.
   *
   * @exclusiveMinimum 0
   */
  maxVertices: number;

  /**
   * Positive physical chord tolerance, millimetres.
   *
   * @exclusiveMinimum 0
   */
  toleranceMm: number;

  /**
   * When true, external chart endpoints are evaluated from their declared
   * native parents.
   */
  nativeParentBindings?: boolean;
}
