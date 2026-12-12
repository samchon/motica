import type { IAutoMovieProfilePoint } from "./IAutoMovieProfilePoint";

/** Author a surface of revolution around local Y. */
export namespace IAutoMovieRevolveProfile {
  /**
   * Revolve the meridian in its authored order.
   *
   * The first and last points close the surface only when both lie on the
   * axis. Pole triangles may collapse. The builder preserves authored winding
   * and does not repair intersections.
   *
   * The metric UVs use reverse circumferential arc and meridian length. A
   * duplicated seam reads zero on one edge and the local circumference on the
   * other. Normals are shared across the seam and at each pole.
   *
   * Changing radius shears the equal-area atlas. Worst anisotropy is `(sqrt(k
   * * k + 4) + k) / (sqrt(k * k + 4) - k)`, with `k = 2 * pi * |dr / ds|` and
   * `s` as meridian length. Use a nondirectional finish when the shear
   * exceeds the texture's tolerance. Every output buffer is new.
   */
  export interface IProps {
    /**
     * Borrowed ordered meridian with at least two finite radius/height points
     * in metres; radius x is nonnegative. Authored order sets winding; ends off
     * the axis remain open rims.
     *
     * @minItems 2
     */
    profile: readonly IAutoMovieProfilePoint[];

    /**
     * Safe integer of at least three angular intervals over 2 pi; checked
     * before allocation. One extra duplicate ring carries the UV seam.
     *
     * @minimum 3
     * @type int64
     * @maximum 9007199254740991
     */
    segments: number;
  }
}
