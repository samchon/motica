import type {
  IAutoMovieMotionHumanFlightRotated,
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

export interface IFlightRotationTurn {
  measure: IAutoMovieMotionHumanFlightRotated;
  closed: number;
  apex: number;
  open: number;
  /** End of the actual integrated motion, in action seconds. */
  end: number;
  read: (time: number) => IAutoMovieMotionHumanPosture;
}
