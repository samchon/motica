import { AutoMovieEnginePlanarRegion } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieProfilePoint,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IBuildingAssembly } from "./IBuildingAssembly";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";
import type { IBuildingWallJoints } from "./IBuildingWallJoints";
import { addBuildingElement } from "./addBuildingElement";
import { buildingHorizontalPlate } from "./buildingHorizontalPlate";
import { buildingRegionModel } from "./buildingRegionModel";

/**
 * Build each planned wall junction.
 */
export function addBuildingWallJoints(
  assembly: IBuildingAssembly,
  level: IBuildingPlansLevel,
  joints: IBuildingWallJoints,
  color: string,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  const warnings: IAutoMovieGeometryError[] = [];
  for (const { key, hull } of joints.hulls) {
    const id: string = `${level.id}/joint/${key}`;
    const region = AutoMovieEnginePlanarRegion.triangulate(
      {
        outer: hull.map(
          (point: IAutoMovieVector3): IAutoMovieProfilePoint => ({
            x: point.x,
            y: point.z,
          }),
        ),
      },
      id,
    );
    if (region.warnings !== undefined) warnings.push(...region.warnings);
    if (!region.success) return { ...region, warnings };
    const model = buildingRegionModel(
      `${assembly.environment.id}/${id}`,
      "wall joint",
      region.value,
      level.height,
      color,
    );
    if (model.warnings !== undefined) warnings.push(...model.warnings);
    if (!model.success) return { ...model, warnings };
    addBuildingElement(
      assembly,
      id,
      "wall joint",
      null,
      buildingHorizontalPlate(level.elevation + level.height / 2),
      model.value,
    );
  }
  return { success: true, value: null, warnings };
}
