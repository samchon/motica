import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The measured dive flight a line-up binds its shape keys to. */
export interface ILineupFlight {
  offset: number;
  release: number;
  takeoff: IAutoMovieMotionHumanPosture;
  shape: IAutoMovieMotionHumanPosture;
  hipsAt(t: number): IAutoMovieVector3;
  entryTime: number;
  finalOffset: IAutoMovieVector3;
}
