import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A leap's measure (`AutoMovieMotionHumanFlight.measureLeap`). */
export interface IAutoMovieMotionHumanFlightLeapt {
  /** Seconds in the air. */
  duration: number;

  /** The velocity at release, world metres per second. */
  velocity: IAutoMovieVector3;

  /** Where the feet land, world metres. */
  landing: IAutoMovieVector3;
}
