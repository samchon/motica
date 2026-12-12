import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

/** The authored turn clock and its heel, ball and returning-sole support. */
export interface IHammerTurnPlan {
  phases: IAutoMovieMotionHumanPhases<string>;
  support: IAutoMovieMotionHumanBase.ISupport<string>;
  decisive: string;
}
