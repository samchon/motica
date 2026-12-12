import type { IAutoMovieMotionHumanLieDown } from "@automovie/interface";

/** Poses whose endpoints are defined by this performer's joint ranges. */
export interface IMatSalutationPoses {
  raised: IAutoMovieMotionHumanLieDown.IPose;
  folded: IAutoMovieMotionHumanLieDown.IPose;
  upward: IAutoMovieMotionHumanLieDown.IPose;
  downward: IAutoMovieMotionHumanLieDown.IPose;
}
