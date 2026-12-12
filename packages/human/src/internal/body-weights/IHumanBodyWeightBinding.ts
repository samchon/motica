import type { AutoMovieSkinJoint, AutoMovieVector3Tuple } from "@automovie/interface";

/** Rest mesh and four-influence buffers before splitting body families. */
export interface IHumanBodyWeightBinding {
  /** Neutral xyz triples in body metres. */
  positions: ArrayLike<number>;
  /** Neutral outward directions in the body frame, one per vertex. */
  normals: ArrayLike<number>;
  /** Triangle corners in vertex order. */
  indices: ArrayLike<number>;
  /** Anatomical landmark positions in the neutral body frame, metres. */
  jointPositions: ReadonlyMap<AutoMovieSkinJoint, AutoMovieVector3Tuple>;
  /** The first vertex at each seam position. */
  coincident: Int32Array;
  /** Joint names in skin slot order. */
  palette: readonly AutoMovieSkinJoint[];
  /** The inverse of the palette. */
  paletteIndex: ReadonlyMap<AutoMovieSkinJoint, number>;
  /** Four palette slots per vertex, updated in place. */
  boneIndices: number[];
  /** Four influences per vertex, updated in place. */
  weights: number[];
}
