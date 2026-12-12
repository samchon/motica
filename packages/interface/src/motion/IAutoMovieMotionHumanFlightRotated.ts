/** A turning flight's measure (`AutoMovieMotionHumanFlight.measureRotate`). */
export interface IAutoMovieMotionHumanFlightRotated {
  /** Seconds in the air. */
  duration: number;

  /** The take-off's angular momentum about the centre of mass, kg m²/s. */
  momentum: number;

  /** The centre of mass's rise above the take-off, metres. */
  apex: number;
}
