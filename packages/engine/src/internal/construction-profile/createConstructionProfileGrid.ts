import type {
  IAutoMovieConstructionProfileGrid,
  IAutoMoviePreparedConstructionProfile,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { createConstructionProfileGridGrid } from "./createConstructionProfileGridGrid";

export function createConstructionProfileGrid(
  prepared: IAutoMoviePreparedConstructionProfile.IPrepared,
  tolerance: number,
): IAutoMovieResult<IAutoMovieConstructionProfileGrid.IGrid[], IAutoMovieGeometryError, null> {
  if (tolerance <= 0)
    return refuseGeometry(
      "mesh",
      "Original profile tessellation needs a positive millimetre chord tolerance.",
      { path: "tolerance", value: tolerance },
    );
  const result: IAutoMovieConstructionProfileGrid.IGrid[] = [];
  for (const loop of prepared.definition.loops) {
    const grid = createConstructionProfileGridGrid(prepared, loop, tolerance);
    if (!grid.success) return grid;
    result.push(grid.value);
  }
  return { success: true, value: result };
}
