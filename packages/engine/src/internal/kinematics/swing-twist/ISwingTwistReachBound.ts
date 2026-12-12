/**
 * A ray's bound, and what the scan's grid can read of its reached swings.
 */
export interface ISwingTwistReachBound {
  /**
   * The upper bound, degrees within [0, 180], of every swing the intervals
   * reach; 0 when none is reached.
   *
   * @minimum 0
   * @maximum 180
   */
  most: number;

  /**
   * The farthest grid step, at most half a turn less one step, that lies
   * inside an interval of reached swings, to the margins; 0 when none does.
   * No grid step past it is reached.
   */
  cell: number;

  /**
   * The least swing of the interval of reached swings that holds `cell`,
   * joined with those overlapping it; null when no interval is reported.
   */
  low: number | null;

  /**
   * That interval's greatest swing; null when none is reported: the circle
   * passes the abduction axis, where the longitude's closed form does not
   * hold, or another interval reaches into the cell past it.
   */
  high: number | null;
}
