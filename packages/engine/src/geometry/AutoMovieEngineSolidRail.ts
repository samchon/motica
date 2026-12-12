import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidAtlas,
  IAutoMovieSolidIntersection,
  IAutoMovieSolidRail,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { SOLID_RAIL_CROSSING_BISECTIONS } from "../internal/solid-rail/SOLID_RAIL_CROSSING_BISECTIONS";
import { SOLID_RAIL_ROUNDING } from "../internal/solid-rail/SOLID_RAIL_ROUNDING";
import { SOLID_RAIL_STEPS } from "../internal/solid-rail/SOLID_RAIL_STEPS";
import { SOLID_RAIL_SWITCHES } from "../internal/solid-rail/SOLID_RAIL_SWITCHES";
import { solidRailAt } from "../internal/solid-rail/solidRailAt";
import { solidRailExplain } from "../internal/solid-rail/solidRailExplain";

/**
 * The two rails at one intersection point, where each surface is trimmed back
 * on its kept side.
 *
 * A square offset uses the surface's first fundamental form G: for preimage
 * tangent c'=(u',v'), e=G^-1(-v',u') satisfies c'^T G e=0, so S__e is
 * perpendicular in world space. The host uses this direction; the part does in
 * square mode. Station mode instead follows the part's fixed-phase station
 * line, s_A=s_+sigma*lambda, preserving its phase columns.
 *
 * A square offset is refined in the normal-section plane spanned by the
 * original surface normal and S_*e, at world chord w from the curve point. A
 * straight chart-line guess precedes Newton on plane/chord equations. With
 * regular well-conditioned jets, the intended rail is geometric rather than a
 * chart-distance offset.
 *
 * Merge keeps the part outside the host; diff keeps its cutter inside. The host
 * remains outside the part. Offset signs come from the other surface's oriented
 * normal, so a tangent or degenerate direction can return null. Local Newton
 * convergence and multiple-face boundary placement are not globally certified.
 */
export namespace AutoMovieEngineSolidRail {
  /** Newton steps of one offset. */
  export const STEPS: number = SOLID_RAIL_STEPS;

  /**
   * Relative residual a rail solve accepts, of the chord plus the curve point's
   * distance from the origin: rounding grows with the coordinates, so a
   * sub-millimetre chord far from the origin converges as a large one does.
   */
  export const ROUNDING: number = SOLID_RAIL_ROUNDING;

  /** Faces one host rail may cross before it is refused. */
  export const SWITCHES: number = SOLID_RAIL_SWITCHES;

  /**
   * Legacy crossing-resolution constant, retained for callers; atlas Newton no
   * longer uses this bisection.
   */
  export const CROSSING_BISECTIONS: number = SOLID_RAIL_CROSSING_BISECTIONS;

  /**
   * The rails at a curve point.
   *
   * @param part The attached part.
   * @param host The host as an atlas (`AutoMovieEngineSolidIntersection.atlas`
   *   for one surface).
   * @param curve The curve point with its preimages and their rates.
   * @param keep Which side of the host the part keeps: `outside` for a merge,
   *   `inside` for a diff.
   * @param partWidth Positive chord, mm; or a fixed `{ station }` in station
   *   mode, required to lie on the kept side of this contact.
   * @param hostWidth Chord from the curve to the host's rail, mm, positive.
   * @param mode How the part's rail leaves the curve; absent, `station`.
   * @param toward The rails' sides from a declared loop
   *   (`IAutoMovieSolidRail.IToward`); absent, from the two surfaces' normals
   *   and `keep`.
   * @param lean The share of its lean a leaning rail keeps; absent, all of it.
   * @param projectLeanAtRail Evaluate the leaning direction in the solved rail's chart.
   * @returns Rails, with a successful null when the local direction or solve
   *   does not settle.
   */
  export function at(
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    curve: IAutoMovieSolidIntersection.IPoint,
    keep: IAutoMovieSolidRail.Keep,
    partWidth: IAutoMovieSolidRail.IAtPartWidth,
    hostWidth: number,
    mode: IAutoMovieSolidRail.Mode = "station",
    toward?: IAutoMovieSolidRail.IToward,
    lean: number = 1,
    projectLeanAtRail: boolean = false,
  ): IAutoMovieResult<IAutoMovieSolidRail.IRail | null, IAutoMovieGeometryError, null> {
    return solidRailAt(
      part,
      host,
      curve,
      keep,
      partWidth,
      hostWidth,
      mode,
      toward,
      lean,
      projectLeanAtRail,
    );
  }

  /**
   * The rails at a curve point, as `at`, with the quantities read and the
   * failed premise named.
   *
   * @param part The attached part.
   * @param host The host as an atlas.
   * @param curve The curve point.
   * @param keep Which side of the host the part keeps.
   * @param partWidth Positive chord, mm, or a fixed `{ station }` in station
   *   mode.
   * @param hostWidth Chord from the curve to the host's rail, mm.
   * @param mode How the part's rail leaves the curve.
   * @param toward The rails' sides from a declared loop; absent, from the
   *   normals and `keep`.
   * @param lean The share of its lean a leaning rail keeps; absent, all of it.
   * @param projectLeanAtRail Evaluate the leaning direction in the solved rail's chart.
   * @returns The explanation; `rail` is what `at` returns.
   */
  export function explain(
    part: IAutoMovieSolidSurface,
    host: IAutoMovieSolidAtlas,
    curve: IAutoMovieSolidIntersection.IPoint,
    keep: IAutoMovieSolidRail.Keep,
    partWidth: IAutoMovieSolidRail.IAtPartWidth,
    hostWidth: number,
    mode: IAutoMovieSolidRail.Mode = "station",
    toward?: IAutoMovieSolidRail.IToward,
    lean: number = 1,
    projectLeanAtRail: boolean = false,
  ): IAutoMovieSolidRail.IExplanation {
    return solidRailExplain(
      part,
      host,
      curve,
      keep,
      partWidth,
      hostWidth,
      mode,
      toward,
      lean,
      projectLeanAtRail,
    );
  }
}
