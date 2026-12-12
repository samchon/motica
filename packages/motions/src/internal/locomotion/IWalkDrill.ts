import type { IPreparedWalkStation } from "./IPreparedWalkStation";

/** Timing already resolved to measure the step of a march. */
export interface IWalkDrill {
  station: IPreparedWalkStation | undefined;
  beats: number[];
  period: number | undefined;
}
