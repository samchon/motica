import type { IAutoMovieMotionHumanBase, IAutoMovieMotionHumanCustody, IAutoMovieMotionHumanPhases } from "@automovie/interface";

/** The authored support and thigh contact that share a reception clock. */
export interface IThighTrapPlan {
  phases: IAutoMovieMotionHumanPhases<string>;
  support: IAutoMovieMotionHumanBase.ISupport<string>;
  strike: IAutoMovieMotionHumanCustody.IStrike<string> & { time: "trap" };
}
