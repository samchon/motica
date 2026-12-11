import type { IAutoMovieMotionHumanForce } from "@automovie/interface";

/** Determine the pull from the instant the partner's base breaks. */
export interface IUnbalance<Instant extends string> extends IAutoMovieMotionHumanForce.IUnbalance<Instant> {
  type: "unbalance";
}
