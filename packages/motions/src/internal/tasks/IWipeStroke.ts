import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

/** The admitted palm path and its two transports in the same action context. */
export interface IWipeStroke {
  side: AutoMovieHumanSide;
  base: IAutoMovieMotionHumanPreparedPart;
  traced: IAutoMovieMotionHumanPreparedPart;
  phases: IAutoMovieMotionHumanPhases<string>;
  support: IAutoMovieMotionHumanContactWindow["support"];
  defaults: readonly IAutoMovieMotionHumanDefault.IUse[];
  warnings: readonly IAutoMovieMotionError[];
  transport(goal: IAutoMovieMotionHumanReach.ITracedGoal): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError>;
}
