import type { IAutoMovieMotionHumanPosture, IAutoMovieVector3 } from "@automovie/interface";

/** The supporting posture and the centre shift in world metres at one instant. */
export interface ILeantBalance {
  beneath: IAutoMovieMotionHumanPosture;
  shift: IAutoMovieVector3;
}
