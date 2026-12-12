/** A continuous axis: a range of one quantity. */
export interface IAutoMovieHumanLimbGoalAxisRange {
  /** The value the law prefers, in the axis's unit: the first one tried. */
  from: number;

  /**
   * The far end of the admitted range, in the axis's unit; may be below
   * `from`.
   */
  to: number;

  /**
   * How finely a value is told apart, in the axis's unit, positive: the
   * planner resolves its choice to it and no finer.
   *
   * @exclusiveMinimum 0
   */
  resolution: number;

  /** The axis's unit, for a reader (`"rad"`, `"m"`). */
  unit: string;

  /**
   * Whether the axis runs both ways from `from`, out to `|to - from|` on
   * either side, the nearer value first and the side toward `to` first at
   * equal distance (a turn either way). One-sided from `from` to `to` when
   * absent.
   */
  symmetric?: true;

  /**
   * Whether a symmetric axis's two far ends are one value (a half turn
   * either way meets at the whole turn), read once. Two values when
   * absent.
   */
  periodic?: true;
}
