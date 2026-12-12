import type { IAutoMovieMotionClockInstant } from "./IAutoMovieMotionClockInstant";
import type { IAutoMovieMotionEvent } from "./IAutoMovieMotionEvent";

/**
 * An action clock resolving named instants and progress in seconds since that
 * action starts. motionClock constructs and admits the clock; action
 * primitives share this capability.
 */
export interface IAutoMovieMotionClock {
  /**
   * Duration, seconds; positive.
   *
   * @exclusiveMinimum 0
   */
  end: number;

  /** The named instants in time order, without `start` and `end`. */
  instants: readonly IAutoMovieMotionClockInstant[];

  /**
   * When an instant is.
   *
   * @param name The instant.
   * @returns Seconds since the action's start.
   * @throws {Error} On an unknown name.
   */
  time(name: string): number;

  /**
   * Uniform progress between two instants.
   *
   * @param start The opening instant.
   * @param end The closing instant.
   * @returns The reader of a progress from the seconds since the action's
   *   start: 0 until `start`, 1 from `end`, linear between; a window of no
   *   length steps at `end`.
   */
  linear(start: string, end: string): (t: number) => number;

  /**
   * Minimum-jerk progress between two instants (Flash and Hogan 1985): the
   * bell-shaped speed of a point-to-point movement, at rest at both ends.
   *
   * @param start The opening instant.
   * @param end The closing instant.
   * @returns The reader of a progress from the seconds since the action's
   *   start: 0 until `start`, 1 from `end`.
   */
  ratio(start: string, end: string): (t: number) => number;

  /**
   * How present something is that rises over one window and falls over a later
   * one: the rise's progress less the fall's.
   *
   * @param rise The window it rises over.
   * @param fall The window it falls over.
   * @returns The reader of a value in [0, 1] from the seconds since the
   *   action's start.
   */
  envelope(
    rise: readonly [string, string],
    fall: readonly [string, string],
  ): (t: number) => number;

  /**
   * The instants as plan events.
   *
   * @returns One event per named instant, in seconds from the clock start.
   */
  events(): IAutoMovieMotionEvent[];
}
