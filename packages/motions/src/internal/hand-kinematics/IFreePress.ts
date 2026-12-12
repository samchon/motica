import type { IAutoMovieMotionHumanHand } from "@automovie/interface";

/** A press whose digit may be free. */
export interface IFreePress extends IAutoMovieMotionHumanHand.IPressSite {
  digit?: IAutoMovieMotionHumanHand.DigitSurface;
}
