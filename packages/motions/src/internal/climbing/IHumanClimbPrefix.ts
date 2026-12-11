import type { IAutoMovieMotionHumanPreparedPart } from "@automovie/interface";

/** A climb stopped on its last admitted support before the requested exit. */
export interface IHumanClimbPrefix extends IAutoMovieMotionHumanPreparedPart {
  /** Action seconds to the final displayed stance, including the opening hold. */
  end: number;
}
