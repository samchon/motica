import type { IAutoMovieMotionError, IAutoMovieMotionHumanPosture, IAutoMovieResult } from "@automovie/interface";

/** The authored capture second and its supporting posture reader. */
export interface IStagedCatchTime {
  time: number;
  /** Check all frame samples before using a support key for fitting. */
  observe(time: number): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null>;

  /** Play the already admitted base between its knots. */
  posture(time: number): IAutoMovieMotionHumanPosture;
}
