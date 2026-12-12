import { AutoMovieEnginePlanarRegion } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieModel,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
} from "@automovie/interface";

import { buildingModel } from "./buildingModel";

/**
 * Extrude an admitted XZ plan encoded in XY into a closed, oriented slab model.
 */
export function buildingRegionModel(
  id: string,
  name: string,
  region: IAutoMovieRegionTriangulation,
  depth: number,
  color: string,
): IAutoMovieResult<IAutoMovieModel, IAutoMovieGeometryError, null> {
  const mesh = AutoMovieEnginePlanarRegion.extrudeTriangulation(region, depth);
  if (!mesh.success) return mesh;
  return {
    success: true,
    value: buildingModel(id, name, { type: "mesh", mesh: mesh.value }, color),
    warnings: mesh.warnings,
  };
}
