import type { IHumanSelfContactMeasurement } from "./IHumanSelfContactMeasurement";

/** Self-contact prepared once over a rest surface and measured per pose. */
export interface IHumanSelfContactSurfaceQuery {
  /** Region names by region number. */
  regions: readonly string[];

  /** Three vertex numbers per triangle. */
  indices: Int32Array;

  /** The region number of each triangle: the region most of its corners hold. */
  triangleRegions: Int32Array;

  /**
   * Measure posed positions of the prepared surface's vertices, `[x, y, z,
   * ...]`, metres.
   */
  measure(positions: ArrayLike<number>): IHumanSelfContactMeasurement;
}
