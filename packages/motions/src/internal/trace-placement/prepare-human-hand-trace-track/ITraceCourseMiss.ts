import type { IAutoMovieVector3 } from "@automovie/interface";

/** Residual in the path frame, with span and timing slip in seconds. */
export interface ITraceCourseMiss {
  delta: IAutoMovieVector3;
  span: number;
  slip: number;
  depth: number;
}
