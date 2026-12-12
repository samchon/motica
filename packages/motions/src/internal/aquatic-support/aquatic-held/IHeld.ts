import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import type { IReading as IAquaticHeldReading } from "./IReading";

/**
 * The arms' prepared hold.
 */
export interface IHeld {
  /**
   * Each held arm's seed at a second inside the span; the first instant's
   * before it and the last's after it.
   */
  seeds: (
    t: number,
  ) => Readonly<Partial<Record<AutoMovieHumanLimb, IAutoMovieSwivelSeed>>>;

  /**
   * Each instant's fitted pose, the arms as their seeds place them.
   */
  readings: readonly IAquaticHeldReading[];

  /** Verify fitted and additional poses against the prepared clearance. */
  clear(readings: readonly IAquaticHeldReading[], fix: string): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
