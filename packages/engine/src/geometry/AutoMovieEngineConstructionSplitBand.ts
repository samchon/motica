import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieBlendColumn,
  IAutoMovieBlendCrossJet,
  IAutoMovieConstructionBandProfile64,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { createConstructionSplitBand } from "../internal/construction-split/createConstructionSplitBand";
import { fanConstructionSplitBand } from "../internal/construction-split/fanConstructionSplitBand";
import { largestConstructionSplitBand } from "../internal/construction-split/largestConstructionSplitBand";
import { profiledConstructionSplitBand } from "../internal/construction-split/profiledConstructionSplitBand";
import { railAtConstructionSplitBand } from "../internal/construction-split/railAtConstructionSplitBand";
import { stripConstructionSplitBand } from "../internal/construction-split/stripConstructionSplitBand";
import { weightConstructionSplitBand } from "../internal/construction-split/weightConstructionSplitBand";

/**
 * One band of a split (`IAutoMovieConstructionSplit`): the join strip between a
 * child's loop on the host's end and the child's rail, published as a two-layer
 * chain (`AutoMovieEngineSolidBlendChain.strip`).
 *
 * The loop's clock `c_k = 2 pi k / n` over `n` columns: for `k <= n/2` the host
 * ring arc, linear in host phase, for `k > n/2` the straight chord from the
 * arc's end point back to its start point. At each column the start ribbon is
 * the host surface's 2-jet leaving its end (`AutoMovieEngineSolidRibbon`) on
 * the arc, and on the chord the declared ruling in the end section's plane,
 * square to the chord and toward the band's own arc (first derivative `L` times
 * that unit, second zero), so both bands meet G1 across the chord; the end
 * ribbon is the child's 2-jet at its rail leaving into its kept side, each
 * first derivative of length `L`, the column's rail-to-rail chord
 * (`AutoMovieEngineSolidBlend`'s chord law). In a crease window the end
 * ribbon's first derivative becomes that chord and its second zero, by the
 * window's C2 weight. The band's ribbons are then scaled by one common factor,
 * at most 1, at which every column's Bezier control points advance
 * monotonically along its chord, so no column turns back (a band whose rails
 * stand far apart across a short drop otherwise folds); the scale changes only
 * the cross parameter's speed, so the G2 meetings hold.
 *
 * With a curved seam (`IAutoMovieConstructionSplit.IProfile`,
 * `AutoMovieEngineConstructionSplitSeam`) the chord columns stand on the seam
 * at equal arclength shares, ruled by the seam plane's normal toward the band's
 * arc, and within the corner window of each fork both sides' ribbons turn by
 * the quintic smoothstep to the inward diagonal at the fork: the arc's inside
 * the host's tangent plane (G1 there, its second derivative falling with the
 * turn), the seam's toward its direction away from the fork. The corner column
 * then leaves the fork transverse to both the arc and the seam.
 *
 * The child's phase at each column is the one whose rail point stands at the
 * loop point's angle about the rail ring's centroid, in the ring's Newell
 * plane. It is admitted only when the ring's angle and the loop's angle both
 * turn once, strictly monotonically, round that centroid (construction.md,
 * Tree: measure monotonicity before choosing a parameter); otherwise the band
 * is refused with the reason.
 */
export namespace AutoMovieEngineConstructionSplitBand {
  /**
   * The rail's station on a side at a phase: its curve's when it has one, else
   * its one station.
   *
   * @param side The side.
   * @param psi The side's phase, radians.
   * @returns The station in millimetres or the rail's finding.
   */
  export function railAt(
    side: IAutoMovieConstructionSplitBand.ISide,
    psi: number,
  ): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return railAtConstructionSplitBand(side, psi);
  }

  /**
   * Build one band, or the reason it cannot be built.
   *
   * @param input The band's sides, arc, normal, columns and crease.
   * @param trace Optional nonthrowing observer of detached actual strip work;
   *   absent, no snapshots are made.
   * @returns The band, or the refusal.
   */
  export function create(
    input: IAutoMovieConstructionSplitBand.IInput,
    trace?: IAutoMovieConstructionSplitBandTrace.Sink,
  ): IAutoMovieResult<IAutoMovieConstructionSplitBand.IBand, IAutoMovieGeometryError, null> {
    return createConstructionSplitBand(input, trace);
  }

  /**
   * Build one band of a split into more than two, or the reason it cannot be
   * built.
   *
   * The loop runs through its stretches in order: on an arc its columns stand
   * at equal steps of host phase from the arc's first phase, on a seam at equal
   * arclength shares from the fork it is read from, and a seam's first column
   * is the fork that ends the arc before it. The ribbons are a two-way band's
   * (`create`): on an arc the host's own 2-jet, on a seam the seam plane's
   * normal toward the band's own loop, and within `corner` of clock of each
   * fork both turn by the quintic smoothstep to the inward diagonal there, the
   * arc's toward the adjacent seam's ruling inside the host's tangent plane and
   * the seam's toward its direction away from the fork. With `square` an arc's
   * ribbon is the host's 2-jet along the chart line square to the end ring
   * instead of along the station line. Two bands that read one seam from its
   * two ends therefore meet G1 across it.
   *
   * @param input The band's sides, stretches, corner and crease.
   * @param count The band's column count.
   * @param trace Optional nonthrowing observer of detached actual strip work;
   *   absent, no snapshots are made.
   * @returns The band with each column's host phase (null on a seam's inner
   *   columns, which read no host), or the refusal.
   */
  export function fan(
    input: IAutoMovieConstructionSplitBand.IFanInput,
    count: number,
    trace?: IAutoMovieConstructionSplitBandTrace.Sink,
  ): IAutoMovieResult<IAutoMovieConstructionSplitBand.IFan, IAutoMovieGeometryError, null> {
    return fanConstructionSplitBand(input, count, trace);
  }

  /**
   * A band's strip from its loop to a child's rail: the shared builder of a
   * split's bands and a port's band.
   *
   * @param name The band's chain name.
   * @param loop The loop's points at the `n` clocks `2 pi k / n`, mm.
   * @param near The start ribbon at column `k` for a column chord of length
   *   `L`, or a refusal.
   * @param outward The start surface's outward normal at column 0.
   * @param child The child side: its surface, its rail station, `into` into its
   *   kept side.
   * @param crease The declared crease window on the child side, or absent.
   * @param correspondence How the child's rail is matched to the loop: by angle
   *   about the rail's centroid, or by arclength share.
   * @param ribbons Whether every column takes the band's one common ribbon
   *   scale, or its own (`column`).
   * @param profiles A port band's cross profiles, their depths in mm
   *   (`IAutoMovieConstructionBandProfile64`); absent, none.
   * @param trace Optional nonthrowing observer of actual columns/common
   *   factor/local passes. Its ribbon derivatives use the normalized cross
   *   parameter.
   * @returns The strip, or the refusal.
   */
  export function strip(
    name: string,
    loop: readonly AutoMovieVector3Tuple[],
    near: (k: number, L: number) => IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null>,
    outward: AutoMovieVector3Tuple,
    child: IAutoMovieConstructionSplitBand.ISide,
    crease?: IAutoMovieConstructionSplit.ICrease,
    correspondence?: "angle" | "length",
    ribbons?: "common" | "column",
    profiles?: readonly IAutoMovieConstructionBandProfile64[],
    trace?: IAutoMovieConstructionSplitBandTrace.Sink,
  ): IAutoMovieResult<IAutoMovieConstructionSplitBand.IStrip, IAutoMovieGeometryError, null> {
    return stripConstructionSplitBand(
      name,
      loop,
      near,
      outward,
      child,
      crease,
      correspondence,
      ribbons,
      profiles,
      trace,
    );
  }

  /**
   * A plain strip's profiled chain (`IAutoMovieConstructionBandProfile64`): the
   * same rail layers with the profiles' interior cross sections (`sections`),
   * each laid from the plain strip's own point along the inward unit normal of
   * the surface the profile is carried on. A port carries it on its exact band
   * (`AutoMovieEngineConstructionPortBand.carried`), so the depth is measured
   * on the band the port publishes as its face.
   *
   * @param plain The strip built without profiles.
   * @param profiles The profiles, depths in mm.
   * @param normals The surface whose normals carry the depth, in the strip's
   *   chart.
   * @returns The profiled chain and its surface, or the refusal.
   */
  export function profiled(
    plain: IAutoMovieConstructionSplitBand.IStrip,
    profiles: readonly IAutoMovieConstructionBandProfile64[],
    normals: IAutoMovieSolidSurface,
  ): IAutoMovieResult<IAutoMovieConstructionSplitBand.IProfiled, IAutoMovieGeometryError, null> {
    return profiledConstructionSplitBand(plain, profiles, normals);
  }

  /**
   * A crease window's weight at a clock: 1 inside `[start, end]`, falling to 0
   * over `transition` on each side by `1 - (10 x^3 - 15 x^4 + 6 x^5)`, `x` the
   * clock distance from the window over the transition, so the weight is C2 in
   * the clock; 0 without a crease.
   *
   * @param c The clock, radians.
   * @param crease The window, or absent.
   * @returns The weight in `[0, 1]`.
   */
  export function weight(
    c: number,
    crease: IAutoMovieConstructionSplit.ICrease | undefined,
  ): number {
    return weightConstructionSplitBand(c, crease);
  }

  /**
   * A column's largest monotone scale found at or below `from`: `from` itself
   * when it holds, else halving until it holds (a ribbon pointing along its
   * chord holds at small enough scales), then 40 bisection steps between the
   * last failing and the first holding value; null when even `1e-9` fails.
   *
   * @param column The column's ribbons.
   * @param from The largest scale to try.
   * @returns The scale found, or null.
   */
  export function largest(
    column: IAutoMovieBlendColumn,
    from: number,
  ): number | null {
    return largestConstructionSplitBand(column, from);
  }
}
