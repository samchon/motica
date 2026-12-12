import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieQuaternion,
  IAutoMovieResult,
} from "@automovie/interface";

/** Observe live inputs while fitting. Playback reads only admitted data. */
export interface IHumanReachSample<T> {
  (posture: IAutoMovieMotionHumanPosture, t: number): T;
  observe?(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    /** Capture the target axes for an oriented endpoint tolerance. */
    target?: (rotation: IAutoMovieQuaternion) => void,
  ): IAutoMovieResult<T, IAutoMovieMotionError, null>;
}
