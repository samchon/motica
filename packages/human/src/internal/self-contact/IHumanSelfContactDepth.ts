import type { IHumanSelfContactPocket } from "./IHumanSelfContactPocket";

/** Penetration evidence for an ordered pair of regions. */
export interface IHumanSelfContactDepth {
  /** The greater penetration in metres, or the local depth of a self fold. */
  readonly depth: number;

  /**
   * Each region's deepest vertex inside the other, in region order.
   * A missing pocket has no vertex. A fold within one region has no
   * separate sides, so the entire tuple is null.
   */
  readonly pockets: readonly [
    IHumanSelfContactPocket | null,
    IHumanSelfContactPocket | null,
  ] | null;
}
