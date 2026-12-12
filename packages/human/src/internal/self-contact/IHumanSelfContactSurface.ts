import type { IAutoMovieMeshPhysicalVertices } from "@automovie/interface";

/** A rest surface split into regions, as self-contact measures it. */
export interface IHumanSelfContactSurface {
  /** Rest positions, `[x, y, z, ...]`, metres. */
  positions: ArrayLike<number>;

  /** Three vertex numbers per triangle. */
  indices: ArrayLike<number>;

  /**
   * Physical source correspondence aligned with the vertices: vertices that
   * share a source are one point of the surface.
   */
  physicalVertices?: IAutoMovieMeshPhysicalVertices;

  /** Region names by region number. */
  regions: readonly string[];

  /** The region number of each vertex. */
  vertexRegions: Int32Array;
}
