import {
  AutoMovieEnginePlanarGeometry,
  AutoMovieEnginePlanarRegion,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieGeometryError,
  IAutoMovieProfilePoint,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IBuildingWalkableResult } from "./IBuildingWalkableResult";
import { insetBuildingRing } from "./insetBuildingRing";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Keep walking support inside the inner faces of the plan's walls.
 *
 * The slab geometry remains unchanged. Its already planned flight apertures
 * keep their exact shapes, while every original wall ring moves inward into the
 * room by half the wall thickness.
 */
export function buildingWalkable(
  walls: readonly IAutoMovieProfilePoint[][],
  slab: readonly IAutoMovieProfilePoint[][],
  anchor: IAutoMovieProfilePoint,
  setback: number,
  path: string,
): IAutoMovieResult<IBuildingWalkableResult, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  const physical: IAutoMovieProfilePoint[][] = [];
  for (const wall of walls) {
    const inset = insetBuildingRing(wall, setback, path);
    if (!inset.success) return inset;
    physical.push(inset.value);
  }
  const outer: IAutoMovieProfilePoint[] = physical[0]!;
  const holes: IAutoMovieProfilePoint[][] = [
    ...physical.slice(1),
    ...slab.slice(walls.length),
  ];
  if (
    !AutoMovieEnginePlanarGeometry.polygonInside(outer, walls[0]!) ||
    walls
      .slice(1)
      .some(
        (hole: IAutoMovieProfilePoint[], index: number): boolean =>
          !AutoMovieEnginePlanarGeometry.polygonInside(
            hole,
            physical[index + 1]!,
          ),
      )
  )
    return refuseBuildingInput(path, setback, `${path} cannot retain a usable floor between its walls`,
      "Reduce the wall thickness or enlarge the room.");
  const triangulated = AutoMovieEnginePlanarRegion.triangulate({ outer, holes }, `${path} support`);
  if (!triangulated.success) return triangulated;
  const region: IAutoMovieRegionTriangulation = triangulated.value;
  if (
    AutoMovieEnginePlanarGeometry.pointInPolygon(anchor, outer) &&
    !holes.some((hole: IAutoMovieProfilePoint[]): boolean =>
      AutoMovieEnginePlanarGeometry.pointInPolygon(anchor, hole),
    )
  )
    return { ...triangulated, value: { rings: [outer, ...holes], anchor } };
  const a: IAutoMovieProfilePoint = region.points[region.triangles[0]!]!;
  const b: IAutoMovieProfilePoint = region.points[region.triangles[1]!]!;
  const c: IAutoMovieProfilePoint = region.points[region.triangles[2]!]!;
  return {
    ...triangulated,
    value: {
      rings: [outer, ...holes],
      anchor: {
        x: a.x + (b.x + c.x - 2 * a.x) / 3,
        y: a.y + (b.y + c.y - 2 * a.y) / 3,
      },
    },
  };
}
