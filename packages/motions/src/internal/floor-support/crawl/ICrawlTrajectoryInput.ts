import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ICrawlSwing } from "./ICrawlSwing";

/*
 * Prepared support trajectories for a crawl. Footprints and exact swing boundaries
 * belong to its finite authored cycle list, and time queries search that list.
 */
/**
 * A finite authored support schedule.
 */
export interface ICrawlTrajectoryInput {
  /** The entry print in world metres. */
  first: IAutoMovieVector3;

  /**
   * World-metre footprint of a limb after its numbered swing, with cycle zero
   * the entry print. The returned point stays unchanged while this prepared
   * trajectory owns it.
   */
  print: (cycle: number) => IAutoMovieVector3;

  /**
   * Seconds of each numbered liftoff, one through cycles. For each limb these
   * times strictly increase, with the same positive swing duration.
   */
  swings: readonly ICrawlSwing[];

  /**
   * Positive seconds from liftoff to touchdown.
   *
   * @exclusiveMinimum 0
   */
  swing: number;

  /** This limb's vertical swing height in metres. */
  height: number;
}
