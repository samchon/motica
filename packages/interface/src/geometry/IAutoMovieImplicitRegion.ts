/**
 * One region's compactly supported implicit field, fitted at rest to a part
 * of a mesh, as implicit skinning composes it (Vaillant et al. 2013).
 *
 * The field is a Hermite radial basis function distance `d(x) = sum_k
 * alpha_k r_k^3 + 3 r_k (beta_k . u_k)`, with `u_k` the offset from centre
 * `k` and `r_k` its length: zero on the surface it was fitted to and
 * negative inside. It is mapped to `[0, 1]`, 1/2 on the surface and 0 beyond
 * `radius` outside.
 */
export interface IAutoMovieImplicitRegion {
  /** Centres, `[x, y, z, ...]`, rest metres. */
  centres: number[];

  /** The weight of each centre's cubic. */
  alphas: number[];

  /** The vector weight of each centre's cubic gradient, `[x, y, z, ...]`. */
  betas: number[];

  /** The compact support's radius, metres. */
  radius: number;

  /**
   * Rest bounds where the field is nonzero, `[minX, minY, minZ, maxX, maxY,
   * maxZ]`, metres.
   */
  bounds: number[];
}
