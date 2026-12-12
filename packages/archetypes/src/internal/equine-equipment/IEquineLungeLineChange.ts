/**
 * A change of the line from one hand to the other at a change of rein, on the
 * film clock.
 */
export interface IEquineLungeLineChange {
  /** Film second the line hand starts in to the middle. */
  from: number;

  /**
   * Seconds each of the three phases takes, positive.
   *
   * @exclusiveMinimum 0
   */
  phase: number;
}
