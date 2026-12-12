/**
 * The variables' and the cost's equilibration scales of one program, which a
 * later program of the same variables reuses (`scaled`'s `fixed`): any
 * positive diagonal scaling leaves a program's minimiser where it is (the
 * scaled program is the same program in other units), so a solve of one
 * optimisation's later subproblems on its first subproblem's scales finds the
 * same step to its own accuracy, read on the data so scaled.
 */
export interface IHumanQuadraticPreparationScaling {
  /**
   * The variables' scales, positive, one a variable.
   */
  d: Float64Array;

  /**
   * The cost's scale, positive.
   *
   * @exclusiveMinimum 0
   */
  c: number;
}
