import type { IAutoMovieMotionSlot } from "@automovie/interface";

/** A claim with its index in the original, ungrouped input. */
export interface IIndexedSlotClaim {
  claim: IAutoMovieMotionSlot.IClaim;
  index: number;
}
