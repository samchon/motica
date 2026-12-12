/**
 * A point on a prepared Human skin: a triangle of its body mesh and the
 * barycentric weights of the triangle's corners.
 *
 * The skin draws each triangle flat between its posed corners, so the same
 * weights of the posed corners place the point on the drawn surface under any
 * pose and expression, and a corner's own point is its vertex.
 */
export interface IAutoMovieHumanSkinPoint {
  /** The triangle's three `bodyMesh` vertex indices. */
  vertices: [number, number, number];

  /** Each corner's barycentric weight, non-negative and summing to one. */
  weights: [number, number, number];
}
