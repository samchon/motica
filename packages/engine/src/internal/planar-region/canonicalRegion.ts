import type {
  IAutoMovieGeometryError,
  IAutoMovieProfilePoint,
  IAutoMovieRegionRing,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
} from "@automovie/interface";

import { measurePlanarArea } from "../planar-area/measurePlanarArea";
import { planarRegionFailure } from "./planarRegionFailure";

/**
 * Validate one planar region and lay its rings out canonically, without cutting
 * triangles.
 *
 * Every point is copied; the outer ring is wound counter-clockwise and each
 * hole clockwise by reversing a ring when its signed area disagrees, and the
 * rings are concatenated outer first, then holes in declared order.
 * `sourceIndices` records each canonical point's index in the flattened input.
 * The input rings are only read.
 *
 * `label` names the region in the returned diagnostic, so `triangulateRegion`
 * says `polygon` while a loft names the failing section, and the author learns
 * which of several sections holds the bad ring. Triangles are left to
 * `trianglesOf` because a loft validates and lays out every section but
 * triangulates only its two end caps.
 * Parameter outer: Outer boundary in XY metres.
 * Parameter holes: Voids inside the outer boundary.
 * Parameter label: Name of the region in diagnostics.
 * Returns: The canonical layout and its enclosed area.
 */
export function canonicalRegion(
  outer: readonly IAutoMovieProfilePoint[],
  holes: ReadonlyArray<readonly IAutoMovieProfilePoint[]>,
  label: string,
): IAutoMovieResult<Omit<IAutoMovieRegionTriangulation, "triangles">, IAutoMovieGeometryError, null> {
  const failure = planarRegionFailure({ outer, holes }, label);
  if (failure !== null) return failure;
  const points: IAutoMovieProfilePoint[] = [];
  const sourceIndices: number[] = [];
  const rings: IAutoMovieRegionRing[] = [];
  let area: number = 0;
  [outer, ...holes].forEach(
    (ring: readonly IAutoMovieProfilePoint[], index: number): void => {
      const copy: IAutoMovieProfilePoint[] = ring.map(
        (point: IAutoMovieProfilePoint): IAutoMovieProfilePoint => ({
          x: point.x,
          y: point.y,
        }),
      );
      const local: number[] = copy.map(
        (_point: IAutoMovieProfilePoint, at: number): number => at,
      );
      // Reversal maps corner k to corner size - 1 - k. A loft refuses sections
      // whose rings disagree in winding, so every section is reversed or none
      // is, and corner k of one section still answers to corner k of the next.
      if (measurePlanarArea(copy) > 0 !== (index === 0)) {
        copy.reverse();
        local.reverse();
      }
      const start: number = points.length;
      rings.push({ start, count: copy.length });
      copy.forEach((point: IAutoMovieProfilePoint, at: number): void => {
        points.push(point);
        sourceIndices.push(start + local[at]!);
      });
      area += measurePlanarArea(copy);
    },
  );
  return { success: true, value: { points, sourceIndices, rings, area } };
}
