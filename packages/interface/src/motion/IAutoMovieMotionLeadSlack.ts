import type { IAutoMovieMotionSlot } from "./IAutoMovieMotionSlot";

/**
 * A line from the holder's hand to the entity's site. The entity keeps
 * station `distance` metres behind the hand along the hand's own path, and
 * the line hangs as a catenary of `length`, taut when its chord reaches that
 * length.
 */
export interface IAutoMovieMotionLeadSlack {
  /** The variant. */
  type: "slack";

  /** The hand's claim on the line's held run (role `lead`). */
  claim: IAutoMovieMotionSlot.IClaim;

  /**
   * The line's length from hand to site, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /**
   * The station kept behind the hand along its path, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  distance: number;
}
