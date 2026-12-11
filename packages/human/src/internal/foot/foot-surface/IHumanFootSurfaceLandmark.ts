import type { IAutoMovieHumanFootPath } from "@automovie/interface";

/** A retained minimum and its source path within one foot module. */
export interface IHumanFootSurfaceLandmark {
  path: number;
  result: IAutoMovieHumanFootPath.IMinimum;
}
