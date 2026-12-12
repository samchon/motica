/** Explicit work and active-column accuracy limits for a small real-matrix SVD. */
export interface IAutoMovieSingularMatrixBudget {
  /**
   * Maximum entries in each input and square right-basis array, separately; a
   * positive safe integer.
   *
   * @type int64
   * @minimum 1
   * @maximum 9007199254740991
   */
  maxEntries: number;

  /**
   * Positive safe-integer maximum complete cyclic sweeps, including the final
   * convergence check.
   *
   * @exclusiveMinimum 0
   */
  maxSweeps: number;

  /**
   * Relative active-column correlation threshold, from 64 machine epsilons
   * through .01.
   *
   * @minimum 1.4210854715202004e-14
   * @maximum 0.01
   */
  orthogonalityTolerance: number;
}
