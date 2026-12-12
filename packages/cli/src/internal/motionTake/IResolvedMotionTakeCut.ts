import type { IAutoMovieMotionTakeAnchor } from "@automovie/interface";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";

/** An admitted edit and its selected source occurrence. */
export interface IResolvedMotionTakeCut extends AutoMovieCliMotionTake.ICutTimeline {
  /** Source address at which the requested take is replayed. */
  anchor: IAutoMovieMotionTakeAnchor;
}
