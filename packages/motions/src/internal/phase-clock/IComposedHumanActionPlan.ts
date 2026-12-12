import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan, IAutoMovieResult } from "@automovie/interface";

/** A composition can supply its outgoing posture to another plan. */
export interface IComposedHumanActionPlan extends IAutoMovieMotionHumanActionPlan {
  prepareOutgoing(): IAutoMovieMotionHumanActionPlan.Read;
  prepare?(): IAutoMovieResult<IComposedHumanActionPlan, IAutoMovieMotionError, IComposedHumanActionPlan | null>;
}
