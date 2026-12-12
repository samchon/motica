import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

/** Foot placement completed before the sitter could take the receiver's lap. */
export interface IHumanLapPrefix extends IAutoMovieMotionHumanPreparedPart {
  /** End of the displayed placement in action seconds. */
  end: number;
}
