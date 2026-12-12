import type { IHumanSelfContactDepth } from "./IHumanSelfContactDepth";

/** Where two regions of one posed Human meet, or one region meets itself. */
export interface IHumanSelfContactPair extends IHumanSelfContactDepth {
  /** The two region names, in the regions' order; equal for one region. */
  regions: readonly [string, string];

  /** Strictly crossing triangle pairs between the regions. */
  crossings: number;

  /** Area of the distinct crossing triangles of both regions, square metres. */
  crossingArea: number;

  /**
   * Area in contact, square metres: half the area of both regions' triangles
   * that cross the other region or face it within
   * `AutoMovieEngineFilmTolerance.REFINEMENT`.
   */
  contactArea: number;

  /** The distinct crossing triangles of both regions, as combined ordinals. */
  triangles: number[];
}
