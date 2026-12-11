import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodySurfaceLoft,
  IAutoMovieHumanSurfaceAppendage,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_BODY_SURFACE_LOFT_LOOP } from "../internal/body-surface/body-surface-loft/HUMAN_BODY_SURFACE_LOFT_LOOP";
import { humanBodySurfaceLoft } from "../internal/body-surface/body-surface-loft/humanBodySurfaceLoft";
import { humanBodySurfaceLoftBoundaryLoops } from "../internal/body-surface/body-surface-loft/humanBodySurfaceLoftBoundaryLoops";
import { humanBodySurfaceLoftHoleEdge } from "../internal/body-surface/body-surface-loft/humanBodySurfaceLoftHoleEdge";
import { humanBodySurfaceLoftJoin } from "../internal/body-surface/body-surface-loft/humanBodySurfaceLoftJoin";
import type { AutoMovieHumanBodySurfacePoles } from "./AutoMovieHumanBodySurfacePoles";

/**
 * A chain lofted between its owned and inherited rings and poles, its holes,
 * and the zipper that joins it to its neighbours.
 */
export namespace AutoMovieHumanBodySurfaceLoft {
  /**
   * Loft one chain between its resolved bottom and top boundaries.
   *
   * Rings are generated at the interior bisection stations in the chain's own
   * phase set. An own boundary ring already has that phase set and joins by an
   * ordinary band; an inherited ring joins by a zipper; a missing boundary is
   * generated at the end height, or at the dome base of a rounded pole, and
   * closed at its pole.
   *
   * @evidence contracts/common.md#principled-implementation Retained pole source.station extends bisection through the public original Point0 domain. Only exact zero tips are omitted as rings; every positive principal section survives.
   * @evidence contracts/common.md#clear-and-simple-design Existing adaptive bands read both regular and retained cap values; the last tiny ring closes at its explicit pole point.
   * @evidence contracts/common.md#prohibited-implementation-shortcuts Does not move an original curve, sample an unpublished source domain or invent a replacement cap law.
   * @evidence contracts/common.md#meaningful-documentation Distinguishes retained original caps, legacy calibrated domes and event-owned cut boundaries; Point0 does not promise physical2 at a zero tip.
   * @evidence contracts/performance.md#efficient-algorithms Extends the existing bounded bisection by at most two owned cap intervals, retaining its tolerance/depth and principal knots.
   * @evidence contracts/performance.md#reuse-equivalent-work Reads the same chain source owner as ring generation, without another body or curve preparation.
   * @evidence contracts/performance.md#bound-retention-and-release-resources Endpoint closures are local to this call; no source cache or mesh is retained globally here.
   */
  export function loft(
    context: IAutoMovieHumanSurfaceContext,
    target: IAutoMovieLoftChain,
    domes: AutoMovieHumanBodySurfacePoles.DomeNormals,
  ): ReturnType<typeof humanBodySurfaceLoft> {
    return humanBodySurfaceLoft(context, target, domes);
  }

  /**
   * Join one appendage to its base: the hole the base left round the root loop,
   * traced from the cells left out, and the strip to the appendage's root
   * ring.
   */
  export function join(
    context: IAutoMovieHumanSurfaceContext,
    appendage: IAutoMovieHumanSurfaceAppendage,
  ): IAutoMovieResult<null, IAutoMovieGeometryError> {
    return humanBodySurfaceLoftJoin(context, appendage);
  }

  /**
   * The hole a base left round a loop: the closed edge of its left-out cells
   * nearest the loop, as vertices and their chart points; for a loop winding
   * round the cap pole, the edge ring whose mean station is the loop's
   * nearest.
   */
  export function holeEdge(
    context: IAutoMovieHumanSurfaceContext,
    baseName: string,
    loopPolygon: IAutoMovieHumanBodySurfaceLoft.HoleEdgeLoopPolygon,
    winding: boolean | undefined = undefined,
  ): IAutoMovieHumanBodySurfaceLoft.HoleEdgeResult {
    return humanBodySurfaceLoftHoleEdge(
      context,
      baseName,
      loopPolygon,
      winding,
    );
  }

  /**
   * The closed edge loops of a set of left-out cells: the cell edges no other
   * left-out cell shares, chained into loops of vertices.
   *
   * @param cells Cells as corner vertices in ring order, quads or triangles.
   */
  export function boundaryLoops(
    cells: readonly (readonly number[])[],
  ): number[][] {
    return humanBodySurfaceLoftBoundaryLoops(cells);
  }

  /** Samples of a root loop when testing cells against it. */
  export const LOOP = HUMAN_BODY_SURFACE_LOFT_LOOP;
}
