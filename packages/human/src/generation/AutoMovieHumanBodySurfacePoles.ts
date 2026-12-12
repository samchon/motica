import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanSurfaceBoundary,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_POLES_ASPECT } from "../internal/body-surface/body-surface-poles/HUMAN_BODY_SURFACE_POLES_ASPECT";
import { HUMAN_BODY_SURFACE_POLES_DOME } from "../internal/body-surface/body-surface-poles/HUMAN_BODY_SURFACE_POLES_DOME";
import { HUMAN_BODY_SURFACE_POLES_DOME_MOST } from "../internal/body-surface/body-surface-poles/HUMAN_BODY_SURFACE_POLES_DOME_MOST";
import { HUMAN_BODY_SURFACE_POLES_DOME_TURN } from "../internal/body-surface/body-surface-poles/HUMAN_BODY_SURFACE_POLES_DOME_TURN";
import { HUMAN_BODY_SURFACE_POLES_FLOOR } from "../internal/body-surface/body-surface-poles/HUMAN_BODY_SURFACE_POLES_FLOOR";
import { humanBodySurfacePolesBoundary } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesBoundary";
import { humanBodySurfacePolesCells } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesCells";
import { humanBodySurfacePolesDomeBase } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesDomeBase";
import { humanBodySurfacePolesDomed } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesDomed";
import { humanBodySurfacePolePoint } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolePoint";
import { humanBodySurfacePolesPole } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesPole";
import { humanBodySurfacePolesZipped } from "../internal/body-surface/body-surface-poles/humanBodySurfacePolesZipped";

/**
 * A chain's closed ends: the pole caps and domes, their base rings, and the
 * cells and boundaries a chain's grid closes on.
 */
export namespace AutoMovieHumanBodySurfacePoles {
  /**
   * Close a chain end with a fan to its pole.
   *
   * A calibrated pole is the recovered critical point (crown, fingertip) or a
   * provisional closure point; without one the end closes at its axis. Both
   * declared endpoint points take precedence over a calibrated fallback or the
   * regular-end axis. A retained cap has already been sampled by the loft
   * owner; its final tiny ring closes at this true tip station. A legacy
   * straight fan alone does not replay an original cap interval.
   *
   * @evidence contracts/common.md#principled-implementation Both pole and opposite are consumed as explicit endpoint point data before calibrated or axis fallbacks.
   * @evidence contracts/common.md#clear-and-simple-design One endpoint owner selects the point and keeps the existing fan/dome emission path.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not replace an original cap profile or promote a finite endpoint point to physical2 or G2 support.
   * @evidence contracts/common.md#meaningful-documentation States point precedence and the fan's distinct source-fidelity limit.
   * @evidence contracts/performance.md#efficient-algorithms Point selection adds one constant check to the existing bounded cap construction.
   * @evidence contracts/performance.md#reuse-equivalent-work Uses the producer's endpoint record without another source or recovered point.
   * @evidence contracts/performance.md#bound-retention-and-release-resources The existing call-owned mesh owns emitted vertices; point selection introduces no retained resource.
   */
  export function pole(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    end: "top" | "bottom",
    ring: number[],
    domes: DomeNormals,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    const point: ReturnType<typeof humanBodySurfacePolePoint> = humanBodySurfacePolePoint(context, target, end);
    if (!point.success) return point;
    humanBodySurfacePolesPole(context, target, end, ring, domes, point.value);
    return { ...point, value: null };
  }

  /**
   * Station where a rounded pole's dome starts, or null to close at the end.
   *
   * The fitter ends a digit chain with a layer of a few tenths of a millimetre
   * round its recovered tip, the next layer 3 to 6 mm inward holding the
   * digit's full section (f1: index finger 0.1 then 5.0 mm radius over 5.4 mm,
   * ring finger 0.7, 1.2 then 5.0 mm). The Hermite interval between them
   * narrows linearly, so the tip lofts as a cone that no dome on its
   * point-sized end ring can round. The dome therefore starts at the first
   * layer from the end whose mean radius reaches {@link FLOOR} of the chain's
   * median layer radius, skipping the point rings. A base whose apex lies
   * closer than {@link ASPECT} of its radius would flatten the end (the crown's
   * last layers are wide and shallow), so such an end keeps its fitted layers.
   */
  export function domeBase(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    end: "top" | "bottom",
  ): ReturnType<typeof humanBodySurfacePolesDomeBase> {
    return humanBodySurfacePolesDomeBase(context, target, end);
  }

  /**
   * Fewest rings of the rounded dome closing a chain at a critical point, plus
   * one.
   */
  export const DOME = HUMAN_BODY_SURFACE_POLES_DOME;

  /** Most rings of such a dome, plus one. */
  export const DOME_MOST = HUMAN_BODY_SURFACE_POLES_DOME_MOST;

  /** Largest turn of a dome's profile between two of its rings, radians. */
  export const DOME_TURN = HUMAN_BODY_SURFACE_POLES_DOME_TURN;

  /** The dome normals emitted for this body's vertices. */
  export type DomeNormals = Map<number, [number, number, number]>;

  /**
   * Normals with the domes' own in place of the faceted mesh's, facing the same
   * way.
   */
  export function domed(
    own: Readonly<DomeNormals>,
    normals: number[],
  ): number[] {
    return humanBodySurfacePolesDomed(own, normals);
  }

  /**
   * Share of a chain's median layer radius below which an end layer is a point
   * ring.
   */
  export const FLOOR = HUMAN_BODY_SURFACE_POLES_FLOOR;

  /** Least apex height of a dome as a share of its base radius. */
  export const ASPECT = HUMAN_BODY_SURFACE_POLES_ASPECT;

  /**
   * Band between two rings of one phase set, leaving out every cell with a
   * corner inside one of the chain's root loops; the cells left out are
   * recorded for the join.
   */
  export function cells(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    lower: readonly number[],
    upper: readonly number[],
    s0: number,
    s1: number,
    phases: readonly number[],
  ): void {
    return humanBodySurfacePolesCells(
      context,
      target,
      lower,
      upper,
      s0,
      s1,
      phases,
    );
  }

  /**
   * Zipper between two rings of different phase sets (a child's band next to
   * the ring it inherits), leaving out every triangle with a corner inside one
   * of the chain's root loops, as {@link cells} does for a band. A trim that
   * spans the ring two chains share reaches into this band, so the opening's
   * hole runs on across the ring without a strip of skin left in it.
   */
  export function zipped(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    lower: readonly number[],
    lowerPhases: readonly number[],
    upper: readonly number[],
    upperPhases: readonly number[],
    s0: number,
    s1: number,
  ): void {
    return humanBodySurfacePolesZipped(
      context,
      target,
      lower,
      lowerPhases,
      upper,
      upperPhases,
      s0,
      s1,
    );
  }

  /** Resolved boundary of a chain end; ends without an event are poles. */
  export function boundary(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    end: "bottom" | "top",
  ): IAutoMovieHumanSurfaceBoundary {
    return humanBodySurfacePolesBoundary(context, target, end);
  }
}
