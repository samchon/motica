import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

/** The guard's admitted tracks and the action second they reach. */
export interface IHumanGuardPreparedPrefix extends IAutoMovieMotionHumanPreparedPart {
  end: number;
}
