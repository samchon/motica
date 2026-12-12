import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

/** A feet-first immersion: the leading foot's gap and the hips path. */
export interface IFootProfile {
  lead: "foot";
  highestGap: number;
  startHips: IAutoMovieVector3;
  rootFromHips: IAutoMovieVector3;
  admitStop(root: IAutoMovieVector3, time: number): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
}
