import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** Inputs for geodesic mesh-graph harmonic skin-weight smoothing. */
export interface ISmoothHumanSkinWeightsInput {
  vertexCount: number;
  positions: readonly number[];
  indices: readonly number[];
  coordinates: readonly number[];
  owners: readonly string[];
  /**
   * For each vertex, the first vertex on its 10-micrometre grid point
   * (`groupCoincidentHumanSkinVertices` at scale 1e5), so seam copies share
   * one graph node.
   */
  coincident: Int32Array;
  jointCount: number;
  boneIndices: number[];
  weights: number[];
  pelvisOriginMetres: AutoMovieVector3Tuple;
  /** Owners whose weights are final, held as Dirichlet nodes. */
  kept?: ReadonlySet<string>;
  /** Target geodesic smoothing sigma in metres (auto-adapts iterations to edge length). */
  targetSigmaMetres?: number;
}
