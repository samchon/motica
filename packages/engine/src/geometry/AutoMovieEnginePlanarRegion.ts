import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMoviePlanarRegion,
  IAutoMoviePlanarRegionExtrusion,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
} from "@automovie/interface";

import { buildPlanarRegionFace } from "../internal/planar-region/buildPlanarRegionFace";
import { readGeometryFailureReason } from "../internal/geometry-result/readGeometryFailureReason";
import { extrudePlanarRegion } from "../internal/planar-region/extrudePlanarRegion";
import { extrudeRegionTriangulation } from "../internal/planar-region/extrudeRegionTriangulation";
import { planarRegionFailure } from "../internal/planar-region/planarRegionFailure";
import { triangulateRegion } from "../internal/planar-region/triangulateRegion";

/** Admit, triangulate and build geometry for a planar region with voids. */
export namespace AutoMovieEnginePlanarRegion {
  /**
   * Return the first region diagnostic when rings lack a usable interior. The
   * outer contour is checked first, followed by each hole, all pairs of
   * contours, then hole containment. Relations use an absolute 1e-12 m or
   * square-metre tolerance as appropriate. The input stays unchanged.
   *
   * @param region Borrowed XY metre contours in either winding.
   * @param label Region name in diagnostics, which defaults to `polygon`.
   * @returns The first ring or containment diagnostic, or null if admitted.
   */
  export function failure(
    region: IAutoMoviePlanarRegion,
    label: string = "polygon",
  ): string | null {
    const failure = planarRegionFailure(region, label);
    return failure === null ? null : readGeometryFailureReason(failure);
  }

  /**
   * Triangulate a simple, possibly concave outer contour and its holes. The
   * copied outer ring is wound counter-clockwise and holes clockwise.
   * Counter-clockwise output triangles face +Z. The original outer-then-hole
   * point identities survive winding changes in `sourceIndices`.
   *
   * @param region Borrowed XY metre contours. Omitted holes mean none.
   * @param label Region name in diagnostics, which defaults to `polygon`.
   * @returns The canonical contours and triangle indices, or the first ring finding.
   * @throws Error when no numerical hole bridge or ear can be found.
   */
  export function triangulate(
    region: IAutoMoviePlanarRegion,
    label: string = "polygon",
  ): IAutoMovieResult<IAutoMovieRegionTriangulation, IAutoMovieGeometryError, null> {
    return triangulateRegion(region.outer, region.holes ?? [], label);
  }

  /**
   * Build one open face with holes at local Z = 0. Each triangle and normal
   * faces +Z and the texture coordinates use the authored XY metres.
   *
   * @param props The visible region and optional cutouts in XY metres.
   * @returns A single-sided mesh or the first ring finding.
   * @throws Error when no numerical hole bridge or ear can be found.
   */
  export function buildFace(
    props: IAutoMoviePlanarRegion,
  ): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
    return buildPlanarRegionFace(props);
  }

  /**
   * Extrude a region and its holes into a closed prism whose volume is the
   * region area times the depth. Each side has a flat normal. Cap texture
   * coordinates use XY metres with V mirrored on the bottom cap. Side
   * coordinates use ring arc length and local Z in metres.
   *
   * @param input Region contours and positive depth in metres. The caps lie at
   *   local Z = ±depth/2.
   * @returns A closed mesh or a depth or ring finding.
   * @throws Error when no numerical hole bridge or ear can be found.
   */
  export function extrude(
    input: IAutoMoviePlanarRegionExtrusion,
  ): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
    return extrudePlanarRegion(input);
  }

  /**
   * Extrude a prepared triangulation in its XY plane.
   *
   * Reuses the canonical rings and cap triangles. Depth is in metres.
   */
  export function extrudeTriangulation(
    plan: IAutoMovieRegionTriangulation,
    depth: number,
  ): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
    return extrudeRegionTriangulation(plan, depth);
  }
}
