import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

export interface IElevatedHeel {
  identity: number;
  aim: IAutoMovieMotionHumanPerformanceAim.IResult;
  /** Check a fitted posture, or the displayed entry when omitted. */
  check(posture?: IAutoMovieMotionHumanPosture, time?: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
