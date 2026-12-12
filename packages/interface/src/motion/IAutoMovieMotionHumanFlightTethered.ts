/** A tethered fall's measure (`AutoMovieMotionHumanFlight.measureTether`). */
export interface IAutoMovieMotionHumanFlightTethered {
  /** Seconds from the jump to the cord's going taut. */
  taut: number;

  /** Seconds from the jump to the lowest point. */
  lowest: number;

  /** The greatest drop below the anchor, metres. */
  drop: number;
}
