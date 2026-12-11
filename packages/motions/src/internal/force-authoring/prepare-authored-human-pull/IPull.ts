import type { IAutoMovieMotionHumanForce } from "@automovie/interface";

/** Apply the force stated by the pulling performer. */
export interface IPull<Instant extends string> extends IAutoMovieMotionHumanForce.IPull<Instant> {
  type: "pull";
}
