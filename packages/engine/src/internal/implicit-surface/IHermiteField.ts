/**
 * A Hermite radial basis function distance field: zero on its centres, with
 * the centres' normals as its gradient there, negative inside.
 */
export interface IHermiteField {
  /** Centres, `[x, y, z, ...]`, metres. */
  centres: Float64Array;

  /** The weight of each centre's cubic. */
  alphas: Float64Array;

  /** The vector weight of each centre's cubic gradient, `[x, y, z, ...]`. */
  betas: Float64Array;
}
