import type { IAutoMovieMotionManner } from "@automovie/interface";

/** The occurrence's choices over a drill row. */
export interface IDrillOptions {
  /**
   * Positive whole repetitions; the row's own when absent.
   *
   * @minimum 1
   * @multipleOf 1
   */
  count?: number;

  /**
   * Seconds each held arrival lasts, at least 0; the row's own when absent.
   *
   * @minimum 0
   */
  hold?: number;

  /** Keep the last pose through the end. */
  stay?: boolean;

  /** Tempo of the moves and scale of the holds. */
  manner?: IAutoMovieMotionManner;
}
