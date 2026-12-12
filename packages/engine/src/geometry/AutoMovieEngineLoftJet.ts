import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieLoftSurfaceJet,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/surface-frame/engineLoftJet";

/**
 * A chain's surface point with its exact first and second derivatives in
 * station and phase.
 *
 * A chain expanded with its jets (every layer carrying its plane, the plane's
 * station derivatives and the coefficients' second derivatives) is, between two
 * layers, `P(s, t) = o(s) + x(s, t) u(s) + z(s, t) v(s)` with coefficient
 * Hermite factors in physical station or a declared pole coordinate, actual
 * analytic frames or the existing component-plane fit, and the actual local
 * source/continuation total2 or legacy phase spline, plus a lift along `w = v x
 * u` and its reliefs along their axes. Each derivative is then the product rule
 * over those factors, each factor's derivative exact:
 *
 * ```text
 * P_s  = o' + x_s u + x u' + z_s v + z v'
 * P_ss = o'' + x_ss u + 2 x_s u' + x u'' + (the same in z, v)
 * P_st = x_st u + x_t u' + z_st v + z_t v'
 * P_t  = x_t u + z_t v,   P_tt = x_tt u + z_tt v
 * ```
 *
 * The strips, the trims' and lids' cross derivatives and the shading normals
 * read these instead of differences of sampled points.
 */
export namespace AutoMovieEngineLoftJet {
  /**
   * Whether the actual local interval owners carry physical2 and every layer
   * carries its frame2. Projection curvatures are required only by actual
   * legacy intervals. This is not complete numeric/regularity validation.
   */
  export function carries(chain: IAutoMovieLoftChain): boolean {
    return implementation.carries(chain);
  }

  /**
   * Jet of a chain at a chart point.
   *
   * @param chain Chain that {@link carries} jets.
   * @param s Station within the chain.
   * @param t Phase, radians.
   */
  export function at(
    chain: IAutoMovieLoftChain,
    s: number,
    t: number,
  ): IAutoMovieResult<IAutoMovieLoftSurfaceJet, IAutoMovieGeometryError, null> {
    return implementation.at(chain, s, t);
  }

  /**
   * Unit normal `P_t x P_s` of a finite jet, or null when its length is at most
   * 1e-12.
   */
  export function normal(
    jet: IAutoMovieLoftSurfaceJet,
  ): AutoMovieVector3Tuple | null {
    return implementation.normal(jet);
  }
}
