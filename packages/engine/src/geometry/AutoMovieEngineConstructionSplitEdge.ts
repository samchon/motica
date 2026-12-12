import type {
  IAutoMovieResult,
  IAutoMovieConstructionBandEdge,
  IAutoMovieConstructionSkinCut,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { carriedConstructionSplitEdge } from "../internal/construction-split/carriedConstructionSplitEdge";
import { carrySurfaceConstructionSplitEdge } from "../internal/construction-split/carrySurfaceConstructionSplitEdge";

/**
 * A split band whose end edge is its child's rail curve at every clock, not
 * only at its columns (`IAutoMovieConstructionSplit.ICut`).
 *
 * The column strip `B(u, c)` ends on the rail at its columns and, between them,
 * on its own interpolation of the columns' ends. With `E(c) = P(rho(chi(c)),
 * chi(c))` the child's point on its rail at the band's correspondence `chi`
 * (the periodic cubic through the columns' child phases) and `V(s) = s^3 (10 -
 * 15 s + 6 s^2)`, `s = u / L`, the band is
 *
 * ```text
 * S(u, c) = B(u, c) + V(u / L) (E(c) - B(L, c))
 * ```
 *
 * `V` is 0 with its first two derivatives at the loop and 1 with them zero at
 * the rail, so `S` keeps the strip's loop edge and its cross 2-jets at both
 * edges and ends on `E(c)` itself. The displacement `E - B(L, .)` vanishes at
 * every column and is the strip's interpolation error between them. Every
 * derivative is the chain rule on the child's 2-jet, the rail's and the
 * correspondence's.
 */
export namespace AutoMovieEngineConstructionSplitEdge {
  /**
   * Carry a column strip's end edge onto its child's rail curve, or the reason
   * it cannot be.
   *
   * @param strip The column strip's surface, chart `(station mm, clock rad)`.
   * @param length The strip's span, mm.
   * @param child The child's skin.
   * @param rail The rail's station at a child phase with two derivatives
   *   (`IAutoMovieConstructionSkinCut.ICut.at`).
   * @param childPhases The child's phase at each column, unwrapped along the
   *   clock.
   * @param start The loop's own curve at a band clock with its first and second
   *   clock derivatives (the host's ring on an arc, the shared seam on a seam),
   *   or absent to keep the strip's loop edge. With it the band's loop edge is
   *   that curve at every clock, carried by the complementary weight `1 - V`,
   *   so two bands that read one seam share its points and tangents between
   *   columns as well as at them; the curve's tangent turns at a fork, where
   *   the loop has its corner.
   * @returns The carried band, or the refusal.
   */
  export function carried(
    strip: IAutoMovieSolidSurface,
    length: number,
    child: IAutoMovieSolidSurface,
    rail: IAutoMovieConstructionSkinCut.ICut["at"],
    childPhases: readonly number[],
    start?: IAutoMovieConstructionBandEdge.Loop,
  ): IAutoMovieResult<IAutoMovieConstructionBandEdge, IAutoMovieGeometryError, null> {
    return carriedConstructionSplitEdge(
      strip,
      length,
      child,
      rail,
      childPhases,
      start,
    );
  }

  /**
   * Carry the ends of a strip onto their actual curves with a quintic cross
   * weight whose first two derivatives vanish at both ends.
   */
  export function carrySurface(
    strip: IAutoMovieSolidSurface,
    length: number,
    edge: IAutoMovieConstructionBandEdge.Loop,
    start?: IAutoMovieConstructionBandEdge.Loop,
  ): IAutoMovieSolidSurface {
    return carrySurfaceConstructionSplitEdge(strip, length, edge, start);
  }
}
