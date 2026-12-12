import type { IAutoMovieVector3 } from "@automovie/interface";

/** One caudal bar of a model's tail, in the model's frame. */
export interface IQuadrupedTailBar {
  /** The bar's joint: its end nearer the dock. */
  base: IAutoMovieVector3;

  /** Its far end. */
  tip: IAutoMovieVector3;

  /** Its radius, metres. */
  radius: number;
}
