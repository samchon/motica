import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyStrip,
  IAutoMovieHumanSurfaceAppendage,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanBodyStripAcross } from "../internal/body-anatomy/body-strip/humanBodyStripAcross";
import { humanBodyStripControls } from "../internal/body-anatomy/body-strip/humanBodyStripControls";
import { humanBodyStripPoint } from "../internal/body-anatomy/body-strip/humanBodyStripPoint";
import { humanBodyStripSurface } from "../internal/body-anatomy/body-strip/humanBodyStripSurface";

/**
 * The strip joining an appendage's end ring to its root loop on a base
 * (the redesign plan's section 3).
 *
 * At each phase u of the appendage's end ring, the strip's column is a
 * clamped cubic B-spline in w from the appendage (w = 0) to the base
 * (w = 1) on uniform knots. Its three control rows at each edge are set by
 * that edge's point and its first and second cross derivatives by arc
 * length, scaled by the edge length `l` (the root's reach times the chord
 * between the edges) and `l^2`, so the strip meets both surfaces with their
 * positions, tangent planes and curvatures (G2) by construction. With knot
 * span h, at w = 0
 *
 * ```text
 * P_0 = A,   P_1 = A + h A' / 3,   P_2 = A + h A' + h^2 A'' / 3
 * ```
 *
 * and symmetrically at w = 1 with the derivatives taken toward the base.
 * Each interior row is the quintic Hermite blend of the two edges at its
 * Greville abscissa, offset in the blend's local frame (its unit tangent
 * along the ring, its unit normal and their cross product) by the root's
 * fitted rows, periodic cubic B-splines in u, so whatever moves an edge
 * carries them. Edge derivatives come from the chains' jets where they
 * carry them, otherwise from differences of the chain functions.
 */
export namespace AutoMovieHumanBodyStrip {
  /**
   * Control rows of the strip's column at ring phase u, from the appendage
   * (first) to the base (last).
   *
   * @param base Base chain.
   * @param appendage Appendage chain.
   * @param root Root description, its reach and interior rows.
   * @param u Ring phase and loop parameter, radians.
   * @param sense Turning sense of the loop in the (phase, station) plane.
   */
  export function controls(
    base: IAutoMovieLoftChain,
    appendage: IAutoMovieLoftChain,
    root: IAutoMovieHumanSurfaceAppendage,
    u: number,
    sense: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple[], IAutoMovieGeometryError, null> {
    return humanBodyStripControls(base, appendage, root, u, sense);
  }

  /** Point of a strip column at w from its control rows. */
  export function point(
    rows: readonly AutoMovieVector3Tuple[],
    w: number,
  ): AutoMovieVector3Tuple {
    return humanBodyStripPoint(rows, w);
  }

  /**
   * First and second derivatives of a chain along the chart direction
   * `(dt, ds)` (phase, station) at a chart point, by arc length: from its
   * jet where the chain carries one, otherwise from differences of its
   * points over about {@link H} mm.
   */
  export function across(
    chain: IAutoMovieLoftChain,
    s: number,
    t: number,
    dt: number,
    ds: number,
  ): IAutoMovieResult<IAutoMovieHumanBodyStrip.IAcross, IAutoMovieGeometryError, null> {
    return humanBodyStripAcross(chain, s, t, dt, ds);
  }

  /** Surface point of a chain at a chart point, the station clamped into the chain. */
  export function surface(
    chain: IAutoMovieLoftChain,
    s: number,
    t: number,
  ): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
    return humanBodyStripSurface(chain, s, t);
  }
}
