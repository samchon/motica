import type { IAutoMovieMotionError, IAutoMovieMotionEvent, IAutoMovieResult } from "@automovie/interface";

/** The `kind: "events"` variant of `Bound`. */
export interface IBoundEvents {
  /**
   * A named occurrence of the current action.
   */
  kind: "events";

  /**
   * Resolve the occurrence against the local named events in order.
   */
  read(events: readonly IAutoMovieMotionEvent[]): IAutoMovieResult<number, IAutoMovieMotionError, null>;
}
