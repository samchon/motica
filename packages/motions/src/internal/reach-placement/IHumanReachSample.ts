import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

/** Observe live inputs while fitting. Playback reads only admitted data. */
export interface IHumanReachSample<T> {
  (posture: IAutoMovieMotionHumanPosture, t: number): T;
  observe?(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieResult<T, IAutoMovieMotionError, null>;
}
