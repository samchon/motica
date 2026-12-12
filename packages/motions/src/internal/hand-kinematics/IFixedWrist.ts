import type { IAutoMovieSeededChainFit } from "@automovie/interface";

/** The attempted wrist fit and both residuals, in metres and degrees. */
export interface IFixedWrist {
  fitted: IAutoMovieSeededChainFit;
  miss: number;
  degrees: number;
  held: boolean;
}
