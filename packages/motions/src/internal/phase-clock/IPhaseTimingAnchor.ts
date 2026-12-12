import type {
  IAutoMovieMotionError,
  IAutoMovieMotionPhasesAt,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * A phase whose length depends on the second it opens at: a cycle span, or a
 * phase pinned to end at a second.
 */
export interface IPhaseTimingAnchor {
  readonly pin?: IAutoMovieMotionPhasesAt;

  /**
   * The phase's seconds when it opens at an action second, never negative.
   */
  measure: (opening: number) => IAutoMovieResult<number, IAutoMovieMotionError, null>;

  /**
   * Refuses the phase when it cannot open at that action second.
   */
  check?: (opening: number) => IAutoMovieMotionError | undefined;
}
