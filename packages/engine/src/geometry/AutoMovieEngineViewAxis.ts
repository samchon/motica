import type {
  AutoMovieVector3Tuple,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewAxis,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/surface-frame/engineViewAxis";

/**
 * Source section planes of the view-to-section operator
 * (`AutoMovieEngineViewLoft`). Straight/horizontal axes have fixed chart
 * directions; level planes remain horizontal while their origins drift. Jointed
 * planes follow their path's quintic-angle turns. Each analytic owner
 * provides derivatives of that same frame in station or an explicitly selected
 * pole coordinate.
 *
 * A section lies square to the part's axis: its origin on the axis, its chart
 * axes `u` and `v` orthonormal in the plane, and the axis direction their frame
 * normal `v x u` (up for a horizontal layer, as
 * `IAutoMovieLoftChain.ILayer.lift` reads it). Where an axis supplies
 * {@link IAxis.jet}, the operator reads the plane's first and second station
 * derivatives, so the chain's quintic station rule reproduces a straight run
 * exactly and follows a turn or a curve by its own derivatives.
 *
 * Minimal transport supplies frame values through Wang, Juttler, Zheng and
 * Liu's double-reflection method (ACM TOG 27(1), 2008), with its stated
 * regular-curve and positive-step premises; its jet differentiates the
 * rotation-minimizing frame law (`u' = -(u . t') t`) at the transported value.
 * Each builder below owns its station, orientation and admission rule.
 */
export namespace AutoMovieEngineViewAxis {
  /**
   * A straight axis: the plane at station 0 moved along its normal `v x u`.
   *
   * @param origin The axis point at station 0, world mm.
   * @param u The chart's `x` axis, unit.
   * @param v The chart's `z` axis, unit and square to `u`.
   * @returns The axis.
   */
  export function straight(
    origin: AutoMovieVector3Tuple,
    u: AutoMovieVector3Tuple,
    v: AutoMovieVector3Tuple,
  ): IAutoMovieViewAxis.IAxis {
    return implementation.straight(origin, u, v);
  }

  /**
   * The level plane at each world height, the station: the framed twin of an
   * unframed chain's layer (`AutoMovieEngineLoftFrame.horizontal`).
   *
   * @returns The axis.
   */
  export function horizontal(): IAutoMovieViewAxis.IAxis {
    return implementation.horizontal();
  }

  /**
   * The level plane at each world height, its origin on a horizontal path:
   * `(x(s), s, z(s))` with `u = +X` and `v = +Z`, the path's two offsets
   * natural cubic splines of the height, so the origin drifts C2 while every
   * plane stays level.
   *
   * @param x The origin's `x` knots by strictly increasing height, mm.
   * @param z The origin's `z` knots by strictly increasing height, mm.
   * @returns The axis; past the end knots each offset continues straight.
   */
  export function level(
    x: readonly IAutoMovieViewAxis.IAxisKnot1[],
    z: readonly IAutoMovieViewAxis.IAxisKnot1[],
  ): IAutoMovieViewAxis.IAxis {
    return implementation.level(x, z);
  }

  /**
   * A jointed axis: straight along each segment between consecutive centres,
   * and at each interior centre a turn from one segment's direction to the next
   * about their common normal, the turned angle the quintic smoothstep `10 x^3
   *
   * - 15 x^4 + 6 x^5`of the share`x`of the turn's arclength`2 h`, so the tangent
   *   and the frames are C2.
   *
   * The station is the arclength of the path from the first centre. The turn
   * is symmetric about its corner's bisector, so it leaves the two segments'
   * lines at the set-back `d` from the centre: its displacement `D = integral
   * of t` over the turn is `d (t_in + t_out)`. The chart axis `u` starts as
   * `up` square to the first segment and turns with every joint's rotation
   * (minimal rotation for a planar turn), `v = u x t`. Subnormal or
   * unrepresentable raw projections are recomputed after max-component
   * direction scaling; ordinary projected norms retain their existing
   * arithmetic.
   *
   * @param centres The first end, the joints and the last end, mm.
   * @param halves Each interior centre's finite nonnegative half arclength, mm;
   *   positive for a nonzero turn, ignored for an exactly straight joint.
   * @param up The chart's first axis at the first segment, with finite norm and
   *   a normal projection longer than 1e-9 of its norm; this existing numerical
   *   conditioning policy is stricter than exact nonparallelism.
   * @returns The axis, or the broken admission rule.
   */
  export function jointed(
    centres: readonly AutoMovieVector3Tuple[],
    halves: readonly number[],
    up: AutoMovieVector3Tuple,
  ): IAutoMovieResult<IAutoMovieViewAxis.IAxis, IAutoMovieGeometryError, null> {
    return implementation.jointed(centres, halves, up);
  }

  /**
   * Each segment's straight run on a jointed axis, so a caller places a site
   * given as a share of a bone at its station: the station of the point at
   * distance `x` along segment `i` is `start + (x - from)` for `x` in `[from,
   * to]`.
   *
   * @param centres The first end, the joints and the last end, mm.
   * @param halves Each interior centre's turn half length, mm.
   * @returns The runs, or the broken admission rule.
   */
  export function runs(
    centres: readonly AutoMovieVector3Tuple[],
    halves: readonly number[],
  ): IAutoMovieResult<IAutoMovieViewAxis.IRun[], IAutoMovieGeometryError, null> {
    return implementation.runs(centres, halves);
  }

  /**
   * A curved axis: the natural cubic spline of the knots' points in station,
   * each plane square to its tangent, the chart axes carried from the first
   * knot by minimal rotation.
   *
   * @param knots At least two, by strictly increasing station.
   * @param u The chart's `x` axis at the first knot; its part along the tangent
   *   there is removed.
   * @param step Largest station step of the double reflection, mm, positive.
   * @returns The axis; stations past the end knots continue the spline's
   *   straight end tangents.
   */
  export function minimal(
    knots: readonly IAutoMovieViewAxis.IAxisKnot[],
    u: AutoMovieVector3Tuple,
    step: number,
  ): IAutoMovieViewAxis.IAxis {
    return implementation.minimal(knots, u, step);
  }

  /**
   * The axis direction of a plane, `v x u`, its length 1 for orthonormal axes.
   *
   * @param frame The plane.
   * @returns The direction stations advance along.
   */
  export function normal(
    frame: IAutoMovieLoftSectionFrame,
  ): AutoMovieVector3Tuple {
    return implementation.normal(frame);
  }
}
