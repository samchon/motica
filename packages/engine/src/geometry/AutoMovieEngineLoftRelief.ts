import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftRelief";

/**
 * Evaluation of a relief's height field over its window.
 *
 * The window maps to the knot range of a clamped-free uniform cubic B-spline in
 * each direction: with `n` control points the parameter runs over `[0, n - 3]`
 * and control point `i` shapes the spans `i - 3 .. i`. The three outer rings of
 * control points being zero, the height and its first and second derivatives
 * vanish at and beyond the window's edge.
 */
export namespace AutoMovieEngineLoftRelief {
  /**
   * Height of the relief at a base station and phase, with its derivatives
   * along station and phase.
   *
   * @param relief Relief to evaluate.
   * @param s Base station, mm.
   * @param t Base phase, radians, any real value.
   * @returns `[d, dd/ds, dd/dt]` in mm, mm per mm and mm per radian; zero
   *   outside the window.
   */
  export function height(
    relief: IAutoMovieLoftRelief,
    s: number,
    t: number,
  ): [number, number, number] {
    return implementation.height(relief, s, t);
  }

  /**
   * Height with its first and second derivatives along station and phase, the
   * lips' station map applied.
   *
   * With the map `D`, the height is `d(s + D(s, t), t)`, so by the chain rule,
   * `sigma = s + D` and `d_1`, `d_2` the field's partials in its station and
   * phase:
   *
   * ```text
   * h_s  = d_1 (1 + D_s)
   * h_t  = d_1 D_t + d_2
   * h_ss = d_11 (1 + D_s)^2 + d_1 D_ss
   * h_st = d_11 (1 + D_s) D_t + d_12 (1 + D_s) + d_1 D_st
   * h_tt = d_11 D_t^2 + 2 d_12 D_t + d_22 + d_1 D_tt
   * ```
   *
   * @returns `[h, h_s, h_t, h_ss, h_st, h_tt]`; zero outside the window.
   */
  export function jet(
    relief: IAutoMovieLoftRelief,
    s: number,
    t: number,
  ): number[] {
    return implementation.jet(relief, s, t);
  }

  /**
   * The world direction the relief's height moves a base point along at a
   * phase, with its first and second derivatives in phase.
   *
   * A fixed axis is its own direction with zero derivatives. With `turn`, the
   * direction is `e(t) = cos(t - c) axis + sin(t - c) turn` about the window's
   * middle phase `c`, so `e' = -sin(t - c) axis + cos(t - c) turn` and `e'' =
   * -e`. It does not depend on the station.
   *
   * @param relief Relief whose direction is read.
   * @param t Base phase, radians, any real value.
   * @returns `[e, e_t, e_tt]`, each a world vector.
   */
  export function direction(
    relief: IAutoMovieLoftRelief,
    t: number,
  ): [AutoMovieVector3Tuple, AutoMovieVector3Tuple, AutoMovieVector3Tuple] {
    return implementation.direction(relief, t);
  }

  /**
   * The unit direction a relief's height moves its base point along at a
   * chart point: its direction field's (`bearing`) where it declares one, else
   * `direction`'s.
   *
   * @param relief Relief whose direction is read.
   * @param s Base station, mm.
   * @param t Base phase, radians, any real value.
   * @returns The world direction.
   */
  export function along(
    relief: IAutoMovieLoftRelief,
    s: number,
    t: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return implementation.along(relief, s, t);
  }

  /**
   * The direction of a relief that declares a direction field
   * (`IAutoMovieLoftRelief.bearing`), with its first and second derivatives in
   * station and phase.
   *
   * With `a = axis`, `b = turn`, `c = a x b`, `g = cos(phi) a + sin(phi) b`
   * and `g' = -sin(phi) a + cos(phi) b`, the direction is `e = cos(psi) g +
   * sin(psi) c`, so for `x`, `y` either of station and phase
   *
   * ```text
   * e_x  = -sin(psi) psi_x g + cos(psi) phi_x g' + cos(psi) psi_x c
   * e_xy = (-cos(psi) (psi_x psi_y + phi_x phi_y) - sin(psi) psi_xy) g
   *      + (cos(psi) phi_xy - sin(psi) (psi_x phi_y + psi_y phi_x)) g'
   *      + (cos(psi) psi_xy - sin(psi) psi_x psi_y) c
   * ```
   *
   * each angle's partials from its own net, so the skin's jet keeps its exact
   * second order. The base's own normal is not the field: the walls are C2
   * across their layers (`AutoMovieEngineStationHermite`'s quintic) and only C1
   * in phase at a conic chain's joins (`AutoMovieEngineLoftSectionNative`), so
   * the normal's second derivatives, which a height along it puts into the
   * skin's, do not exist there, and the skin would crease at every layer.
   *
   * @param relief Relief whose direction is read; it declares `bearing` and
   *   `turn`.
   * @param s Base station, mm.
   * @param t Base phase, radians, any real value.
   */
  export function bearing(
    relief: IAutoMovieLoftRelief,
    s: number,
    t: number,
  ): IAutoMovieResult<IAutoMovieLoftRelief.IBearingJet, IAutoMovieGeometryError, null> {
    return implementation.bearing(relief, s, t);
  }

  /**
   * Phase width of a finite window, radians, in `(0, 2 pi]`; equal endpoints
   * mean one turn.
   */
  export function width(relief: IAutoMovieLoftRelief): number {
    return implementation.width(relief);
  }
}
