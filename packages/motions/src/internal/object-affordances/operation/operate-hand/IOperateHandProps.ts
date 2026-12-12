import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieMotionHumanStrikingHeld,
} from "@automovie/interface";

/**
 * The record of `IOperateHandProps`'s site.
 */
export type IOperateHandProps = {
  clock: IAutoMovieMotionClock;
  place: IAutoMovieMotionHumanPerformanceAim.IResult;
  part: IAutoMovieMotionHumanOperateDrive.IPart | undefined;
  hinge: IAutoMovieMotionHumanOperateDrive.IHinge | undefined;
  inserted: IAutoMovieMotionHumanStrikingHeld.ITool | undefined;
  upright: number;
};
