/**
 * Two triangles of one surface that face each other within a reach without
 * crossing, addressed by their source triangle ordinals, `triangle` the lower.
 *
 * They face each other when their normals point against each other, a
 * negative dot product, as two skin sheets pressed together do; neighbours on
 * one smooth sheet point alike and never face.
 */
export interface IAutoMovieMeshFacingPair {
  /** Lower zero-based triangle ordinal in the source index order. */
  triangle: number;

  /** Higher zero-based triangle ordinal in the source index order. */
  other: number;

  /** Least distance between the two triangles, in metres. */
  distance: number;
}
