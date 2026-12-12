import type { IAutoMovieVector3 } from "@automovie/interface";

/** The admitted end and dressed floor point of a walking station. */
export interface IPreparedWalkStation {
  end: number;
  point(time: number): IAutoMovieVector3;
}
