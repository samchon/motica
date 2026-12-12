/** A loop or part of one in the vertical plane. */
export interface IAutoMovieEngineMotionFlightLoop {
  /** Selects a loop. */
  type: "loop";

  /**
   * The loop's radius, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /** The path's turn, degrees, nonzero, positive nose up; 360 is a whole loop. */
  angle: number;

  /**
   * The speed at its end, metres per second, positive.
   *
   * @exclusiveMinimum 0
   */
  speed: number;
}
