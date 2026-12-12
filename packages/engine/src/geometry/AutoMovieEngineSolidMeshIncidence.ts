import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshIncidence,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidMeshIncidenceWalks } from "../internal/solid-mesh/solidMeshIncidenceWalks";

/**
 * Native-chart halfedge incidence after shared constraint subdivision.
 *
 * Every vertex retains all outgoing incidences. Counterclockwise angular order
 * and the clockwise successor of each twin walk the boundary on the left. Walks
 * are boundary components, not necessarily separate faces: disconnected holes
 * can belong to one face. A periodic walk can close in the surface while
 * retaining a nonzero cover winding. Selection and triangulation belong later.
 */
export namespace AutoMovieEngineSolidMeshIncidence {
  /**
   * Read every directed boundary component of an already split constraint
   * graph.
   */
  export function walks(
    vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
    segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
    period?: number,
  ): IAutoMovieResult<IAutoMovieSolidMeshIncidence.IWalk[], IAutoMovieGeometryError, null> {
    return solidMeshIncidenceWalks(vertices, segments, period);
  }
}
