import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidMeshConstraintsContains } from "../internal/solid-mesh/solidMeshConstraintsContains";
import { solidMeshConstraintsImages } from "../internal/solid-mesh/solidMeshConstraintsImages";
import { solidMeshConstraintsKey } from "../internal/solid-mesh/solidMeshConstraintsKey";
import { solidMeshConstraintsMidpoint } from "../internal/solid-mesh/solidMeshConstraintsMidpoint";
import { solidMeshConstraintsPairKey } from "../internal/solid-mesh/solidMeshConstraintsPairKey";
import { solidMeshConstraintsSplit } from "../internal/solid-mesh/solidMeshConstraintsSplit";
import { solidMeshConstraintsTurnKey } from "../internal/solid-mesh/solidMeshConstraintsTurnKey";

/**
 * Partition existing indexed chart constraints without inventing or welding a
 * point.
 *
 * T junctions and collinear overlaps are split at the caller's existing
 * vertices. Every subconstraint retains all of its original segment indices.
 * Proper crossings require a supplied shared vertex: that vertex belongs to the
 * analytic boundary producer, not a later triangle reconstruction. Periodic
 * edges carry an explicit cover turn, so coincident endpoints on different
 * sheets do not erase winding.
 */
export namespace AutoMovieEngineSolidMeshConstraints {
  /**
   * The identity of an unoriented chart edge, including the cover turn from its
   * first vertex to its second: the same for an edge and its reverse.
   *
   * @param edge The edge.
   * @returns Its key.
   */
  export function key(edge: IAutoMovieSolidMeshConstraints.ISegment): string {
    return solidMeshConstraintsKey(edge);
  }

  /**
   * {@link key} from an edge's parts.
   *
   * @param a The first vertex.
   * @param b The second vertex.
   * @param turn The cover turn from the first vertex to the second.
   * @returns The edge's key.
   */
  export function turnKey(a: number, b: number, turn: number): string {
    return solidMeshConstraintsTurnKey(a, b, turn);
  }

  /**
   * The identity of an unoriented vertex pair, whatever cover turn joins it.
   *
   * @param a One vertex.
   * @param b The other vertex.
   * @returns The pair's key.
   */
  export function pairKey(a: number, b: number): string {
    return solidMeshConstraintsPairKey(a, b);
  }

  /**
   * The midpoint of two chart points, formed without the overflow of adding two
   * extreme coordinates.
   *
   * @param a The first point.
   * @param b The second point.
   * @returns Their midpoint; a coordinate the two share is kept exactly.
   */
  export function midpoint(
    a: Readonly<AutoMovieVector2Tuple>,
    b: Readonly<AutoMovieVector2Tuple>,
  ): AutoMovieVector2Tuple {
    return solidMeshConstraintsMidpoint(a, b);
  }

  /**
   * The cover turns of a periodic coordinate that can meet an edge at most one
   * period long: the turn nearest the edge's midpoint and its two neighbours.
   *
   * @param value The coordinate compared, on the chart's second axis.
   * @param first The edge's first coordinate on that axis.
   * @param last The edge's second coordinate on that axis.
   * @param period The second axis' period; omitted on an open chart.
   * @returns The turns; `[0]` on an open chart.
   */
  export function images(
    value: number,
    first: number,
    last: number,
    period: number | undefined,
  ): number[] {
    return solidMeshConstraintsImages(value, first, last, period);
  }

  /** Whether an existing constraint contains this represented chart point. */
  export function contains(
    vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
    segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
    point: Readonly<AutoMovieVector2Tuple>,
    period?: number,
  ): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
    return solidMeshConstraintsContains(vertices, segments, point, period);
  }

  /**
   * Split already evaluated constraints; return their named premise failure
   * unchanged. Each primitive spans at most one period. Callers segment longer
   * source paths before this operation, as the existing sampled trim/grid
   * producers do.
   */
  export function split(
    vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
    segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
    period?: number,
  ): IAutoMovieResult<IAutoMovieSolidMeshConstraints.IEdge[], IAutoMovieGeometryError, null> {
    return solidMeshConstraintsSplit(vertices, segments, period);
  }
}
