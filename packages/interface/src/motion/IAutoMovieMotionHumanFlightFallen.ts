/** A long fall's measure (`AutoMovieMotionHumanFlight.measureFall`). */
export interface IAutoMovieMotionHumanFlightFallen {
  /** Seconds from the exit to the canopy's opening; to the landing without one. */
  open: number;

  /** Seconds from the exit to the landing. */
  land: number;

  /** The terminal speed of the falling shape, metres per second. */
  terminal: number;

  /** The speed at the landing, metres per second. */
  speed: number;
}
