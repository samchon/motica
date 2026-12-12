import type { IAutoMovieMotionHumanExercise } from "@automovie/interface";

/** A standing exercise's default spans and its pause on top. */
export interface IStandingExerciseTempo {
  /** The eccentric, bottom and concentric seconds when no tempo is given. */
  tempo: IAutoMovieMotionHumanExercise.ITempo;

  /** Seconds each repetition pauses on top, at least zero. */
  top: number;
}
