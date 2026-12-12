/**
 * A scalar objective's contribution along one sparse derivative.
 */
export interface IHumanInteractionMeshStepRow {
  /**
   * The indices of the included Cartesian components.
   */
  index: readonly number[];

  /**
   * The scalar quantity's first derivative in each component.
   */
  coef: readonly number[];

  /**
   * The energy derivative in the scalar quantity.
   */
  slope: number;

  /**
   * The nonnegative energy curvature in the scalar quantity.
   *
   * @minimum 0
   */
  curvature: number;
}
