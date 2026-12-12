/** A straight leg, level, climbing or descending. */
export interface IAutoMovieEngineMotionFlightClimb {
  /** Selects a straight leg. */
  type: "climb";

  /**
   * Metres flown, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /** The path's angle above level, degrees, reached smoothly; 0 is level. */
  angle: number;

  /**
   * The speed at its end, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;
}
