import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanGrip,
} from "@automovie/interface";

/** Entry grip and the requested custody operation for the implement. */
export interface IHammerTurnHeldPlan {
  lead: AutoMovieHumanSide;
  grip: IAutoMovieMotionHumanGrip.IOn<string>;
  launch?: IAutoMovieMotionHumanCustody.ILaunch<string>;
}
