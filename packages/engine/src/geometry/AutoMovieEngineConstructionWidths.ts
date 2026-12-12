import type {
  IAutoMovieResult,
  IAutoMovieConstructionWidth,
  IAutoMovieConstructionWidths,
  IAutoMovieSolidJoin,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionWidths } from "../internal/solid-construction/createConstructionWidths";
import { tracedConstructionWidths } from "../internal/solid-construction/tracedConstructionWidths";

/**
 * A join's width records as the kernel's width laws in millimetres
 * (`IAutoMovieSolidJoin.IInput.width`).
 *
 * A fold's radius is one value or, with `radii`, the periodic cubic through a
 * table of values round the loop. With a `reach` the ball's term is each side's
 * own chord to the ball's contact on its wall's circle of curvature across the
 * curve, exact on planes, spheres and cylinders
 * cut square to their axes and equal to `R tan(beta / 2)` on a wedge, and a
 * ball whose tangent length passes the cap is refused as `cleft` instead of
 * being cut at it.
 *
 * A fold with a `reach` reads `hypot(reach, R tan(beta / 2))` on a wedge:
 * between a constant radius, whose tangent length vanishes with the turn, and a
 * constant range distance, whose radius `d / tan(beta / 2)` grows without bound
 * as the turn closes (Chuang and Hwang 1997, variable-radius blending by
 * constrained spine generation, section 3), it keeps the rolling radius `chord
 * / tan(beta / 2)` at least `R` on a fold and the chord at least the reach on a
 * tangent arc, smoothly between. Where the ball governs the chord (`R tan(beta
 * / 2)` at least the reach) its radius must fit both surfaces (`concave`), or
 * the law is refused as `fold radius`.
 *
 * A constant chord is one value; a chord table is the periodic cubic B-spline
 * through its values at uniform curve parameters from 0. The two laws read from
 * the surfaces, the fold's `R tan(beta / 2)` and the curvature's `share /
 * max(|k|, kappa_g)` (`kappa_g` the curve's geodesic curvature toward a
 * square-offset rail, `toward`), are evaluated at every point of the traced
 * curve and read between them by the periodic cubic B-spline through those
 * values from the seed's parameter, so every law is C2 round the loop. A
 * `station` width is the part's fixed rail station under the phase parameter
 * and is refused anywhere else.
 */
export namespace AutoMovieEngineConstructionWidths {
  /**
   * Whether a width is read from the traced curve.
   *
   * @param width The width.
   * @returns True for `fold`, `curvature` and a chord table read at the part's
   *   phase.
   */
  export function traced(width: IAutoMovieConstructionWidth): boolean {
    return tracedConstructionWidths(width);
  }

  /**
   * The part's and the host's width laws.
   *
   * @param part The part's width.
   * @param host The host's width.
   * @param phase Whether the curve's parameter is the part's phase.
   * @param curve The traced curve and its sides, or null when neither width is
   *   read from it.
   * @returns The laws, or the premise one breaks.
   *
   *   The periodic interpolant passes through the admitted knot values but is not
   *   shape-preserving: positive samples or sampled caps do not guarantee
   *   positivity or the same cap between knots. Constant chord callbacks also
   *   keep reading their supplied width record, which must remain unchanged.
   *
   *   A curvature law also keeps every square-offset rail a regular offset of the
   *   curve (`toward`): the host's rail always, the part's unless the curve
   *   uses its phase, whose station rail does not offset square. A constant
   *   chord or table gets no such bound: a chord past that radius folds the
   *   blend and the join refuses it (`IAutoMovieConstructionWidth`).
   */
  export function create(
    part: IAutoMovieConstructionWidth,
    host: IAutoMovieConstructionWidth,
    phase: boolean,
    curve: IAutoMovieConstructionWidths.ITraced | null,
  ): IAutoMovieResult<IAutoMovieSolidJoin.IInput["width"], IAutoMovieGeometryError, null> {
    return createConstructionWidths(part, host, phase, curve);
  }
}
