/** A ground roll, the rotation and the climb away. */
export interface IAutoMovieEngineMotionFlightTakeoff {
  /** Selects a take-off. */
  type: "takeoff";

  /**
   * The speed the nose is raised at, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  rotate: number;

  /**
   * The nose's angle above level at lift-off, degrees, positive.
   *
   * @exclusiveMinimum 0
   */
  pitch: number;

  /**
   * Seconds the rotation takes, positive.
   *
   * @exclusiveMinimum 0
   */
  duration: number;

  /**
   * The path's angle above level after lift-off, degrees, positive.
   *
   * @exclusiveMinimum 0
   */
  climb: number;

  /** The speed at its end, metres per second, above `rotate`. */
  speed: number;

  /**
   * The height gained, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  height: number;
}
