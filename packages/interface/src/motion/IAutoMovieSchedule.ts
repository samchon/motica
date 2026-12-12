import type { IAutoMovieScheduleEntry } from "./IAutoMovieScheduleEntry";

/**
 * A composition resolved on the film clock.
 *
 * Intent and state records remain shared with their producers.
 */
export interface IAutoMovieSchedule {
  /** Every placed intent, by start then walk order. */
  readonly entries: readonly IAutoMovieScheduleEntry[];

  /**
   * Latest cursor or entry end measured from film origin zero, never below
   * zero; zero for an empty composition. Negative-time entries do not move the
   * origin.
   */
  readonly end: number;
}
