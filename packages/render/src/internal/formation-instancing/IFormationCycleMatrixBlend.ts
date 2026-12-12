/** An adjacent sample mixed into a baked cycle matrix read. */
export interface IFormationCycleMatrixBlend {
  /** Zero-based adjacent sample. */
  readonly second: number;

  /**
   * Weight of the adjacent sample, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  readonly share: number;
}
