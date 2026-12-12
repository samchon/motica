import { AutoMovieEnginePlanarRegion } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieGeometryError,
  IAutoMovieProfilePoint,
  IAutoMovieResult,
  IAutoMovieRegionTriangulation,
} from "@automovie/interface";

import type { IAutoMovieArchetypeEnvironmentBuildingFootprint } from "../../environments/IAutoMovieArchetypeEnvironmentBuildingFootprint";
import type { IAutoMovieArchetypeEnvironmentBuildingPoint } from "../../environments/IAutoMovieArchetypeEnvironmentBuildingPoint";
import type { IBuildingPlansRegion } from "./IBuildingPlansRegion";
import { buildingPlanPoint } from "./buildingPlanPoint";
import { largestBuildingTriangleCenter } from "./largestBuildingTriangleCenter";
import { positiveBuildingMetres } from "./positiveBuildingMetres";

/**
 * Turn either footprint syntax into canonical rings, shared triangles and a
 * guaranteed interior frame origin.
 */
export function draftBuildingRegion(
  footprint: IAutoMovieArchetypeEnvironmentBuildingFootprint,
  path: string,
): IAutoMovieResult<IBuildingPlansRegion, IAutoMovieArchetypeError | IAutoMovieGeometryError, null> {
  let outer: readonly IAutoMovieArchetypeEnvironmentBuildingPoint[];
  let holes: readonly (readonly IAutoMovieArchetypeEnvironmentBuildingPoint[])[] =
    [];
  let center: IAutoMovieProfilePoint | undefined;
  if (footprint.type === "polygon") {
    outer = footprint.value.vertices;
    holes = footprint.value.holes ?? [];
  } else {
    const { x, z, width, depth } = footprint.value;
    const admittedWidth = positiveBuildingMetres(width, `${path}.width`);
    if (!admittedWidth.success) return admittedWidth;
    const admittedDepth = positiveBuildingMetres(depth, `${path}.depth`);
    if (!admittedDepth.success) return admittedDepth;
    const right: number = x + admittedWidth.value;
    const back: number = z + admittedDepth.value;
    outer = [
      { x, z },
      { x: right, z },
      { x: right, z: back },
      { x, z: back },
    ];
    center = { x: x + width / 2, y: z + depth / 2 };
  }
  const triangulated = AutoMovieEnginePlanarRegion.triangulate({
    outer: outer.map(buildingPlanPoint),
    holes: holes.map((ring): IAutoMovieProfilePoint[] => ring.map(buildingPlanPoint)),
  }, path);
  if (!triangulated.success) return triangulated;
  const region: IAutoMovieRegionTriangulation = triangulated.value;
  const rings: IAutoMovieProfilePoint[][] = region.rings.map(
    ({ start, count }): IAutoMovieProfilePoint[] =>
      region.points.slice(start, start + count),
  );
  const bounds: [number, number, number, number] = [
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
  ];
  for (const { x, y } of rings[0]!) {
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x);
    bounds[3] = Math.max(bounds[3], y);
  }
  return {
    ...triangulated,
    value: { region, rings, anchor: center ?? largestBuildingTriangleCenter(region), bounds },
  };
}
