/** A banked turn, level or climbing. */
export interface IAutoMovieEngineMotionFlightTurn {
  /** Selects a turn. */
  type: "turn";

  /**
   * The turn's radius seen from above, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /** The heading's change, degrees, nonzero, positive to the left. */
  angle: number;

  /** The path's angle above level, degrees; 0 when absent. */
  climb?: number;

  /**
   * The speed at its end, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;
}
