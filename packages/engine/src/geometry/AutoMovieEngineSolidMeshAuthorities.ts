import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMesh,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidMeshAuthoritiesCollect } from "../internal/solid-mesh/solidMeshAuthoritiesCollect";
import { solidMeshAuthoritiesConsumedByCell } from "../internal/solid-mesh/solidMeshAuthoritiesConsumedByCell";
import { solidMeshAuthoritiesDomainSegments } from "../internal/solid-mesh/solidMeshAuthoritiesDomainSegments";

/**
 * Admit authoritative indexed trim and original-domain chart occurrences.
 *
 * Shared IDs keep their own face charts and exact integer periodic lifts.
 * Original domain authorities seed and protect the real rectangular sides; they
 * are never cutting loops. This distinction lets open-boundary provenance
 * retain a genuine source end while a coincident actual trim remains
 * uncappable.
 */
export namespace AutoMovieEngineSolidMeshAuthorities {
  /**
   * An exact cell side consumes both authority endpoints through the existing
   * grid lookup.
   */
  export function consumedByCell(
    a: Readonly<AutoMovieVector2Tuple>,
    b: Readonly<AutoMovieVector2Tuple>,
    u: Readonly<AutoMovieVector2Tuple>,
    v: Readonly<AutoMovieVector2Tuple>,
  ): boolean {
    return solidMeshAuthoritiesConsumedByCell(a, b, u, v);
  }

  /**
   * Seed actual rectangular domain points; return a named premise before any
   * source or mesh write.
   */
  export function domainSegments(
    mesh: IAutoMovieSolidMesh.IMesh,
    input: IAutoMovieSolidMesh.IFace,
    chart: Map<number, Readonly<AutoMovieVector2Tuple>>,
    period: number | undefined,
  ): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
    return solidMeshAuthoritiesDomainSegments(mesh, input, chart, period);
  }
  /**
   * Preserve original IDs; every repeated phase must equal the first authority
   * plus its explicit integer period in binary64. Original loops remain
   * unchanged for membership, so no near-coordinate canonicalization replaces
   * their input.
   */
  export function collect(
    mesh: IAutoMovieSolidMesh.IMesh,
    loops: readonly IAutoMovieSolidMesh.ILoop[],
    chart: Map<number, Readonly<AutoMovieVector2Tuple>>,
    period: number | undefined,
  ): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
    return solidMeshAuthoritiesCollect(mesh, loops, chart, period);
  }
}
