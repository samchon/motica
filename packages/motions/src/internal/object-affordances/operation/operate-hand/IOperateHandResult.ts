import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieResult,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * The record of `IOperateHandResult`'s site.
 */
export type IOperateHandResult = {
  target: (
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
    t?: number,
  ) => IAutoMovieMotionHumanArmTarget.ITarget;
  wrist: (
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
    t?: number,
  ) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>;
  wristAt: (
    posture: IAutoMovieMotionHumanPosture,
    ratio: number,
    t?: number,
  ) => IAutoMovieVector3;
  linearWrist?: {
    readonly origin: IAutoMovieVector3;
    readonly travel: number | undefined;
  };
};
