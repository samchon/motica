import type { ISolidCycleWindingEnd } from "./ISolidCycleWindingEnd";

/** Cycle-invariant values; the caller keeps coordinates and kind. */
export interface ISolidCyclePrepared {
  /** Lowest and highest unwrapped v of a hole or an island (`span`). */
  span?: [number, number];
  /** Winding endpoint and its integer turn from the segment start. */
  ends?: ISolidCycleWindingEnd[];
  /**
   * Per winding segment, whether both vertices lie on the exact curve.
   *
   * See `IAutoMovieSolidCycle.ICycle.along`.
   */
  on?: boolean[];
}
