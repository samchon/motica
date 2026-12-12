import type { IAutoMovieMotionHumanHand, IAutoMovieVector3 } from "@automovie/interface";

/** A digit's wrist place and its cheapest remaining path. */
export interface IFingerStep {
  digit: IAutoMovieMotionHumanHand.DigitSurface;
  place: IAutoMovieVector3;
  cost: number;
  next: IFingerStep | undefined;
}
