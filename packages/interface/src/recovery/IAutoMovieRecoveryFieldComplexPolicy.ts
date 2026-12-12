import type { IAutoMovieRecoveryEventCompilationPolicy } from "..";

/** Local chart budgets and aggregate field-complex admission limits. */

export interface IAutoMovieRecoveryFieldComplexPolicy extends IAutoMovieRecoveryEventCompilationPolicy {
  /**
   * Positive safe-integer limit on admitted chart declarations.
   *
   * @exclusiveMinimum 0
   */
  maxCharts: number;

  /**
   * Positive safe-integer limit on native coefficient owners.
   *
   * @exclusiveMinimum 0
   */
  maxNativeOwners: number;

  /**
   * Positive safe-integer aggregate patch budget.
   *
   * @exclusiveMinimum 0
   */
  maxTotalPatches: number;
}
