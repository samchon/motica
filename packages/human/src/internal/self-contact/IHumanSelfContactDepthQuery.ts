import type { IHumanSelfContactDepth } from "./IHumanSelfContactDepth";

/** Read one pair's depth from a posed surface and ordered triangle pairs. */
export interface IHumanSelfContactDepthQuery {
  (
    low: number,
    high: number,
    crossings: readonly number[],
  ): IHumanSelfContactDepth;
}
