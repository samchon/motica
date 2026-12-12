import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieRegionTriangulation,
  IAutoMovieResult,
} from "@automovie/interface";

import { emitPlanarRegionPrism } from "./emitPlanarRegionPrism";
import { planarExtrusionDepthFailure } from "./planarExtrusionDepthFailure";

/** Extrude contours already admitted and triangulated in their XY plane. */
export function extrudeRegionTriangulation(
  plan: IAutoMovieRegionTriangulation,
  depth: number,
): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
  const failure = planarExtrusionDepthFailure(depth);
  if (failure !== null) return failure;
  return { success: true, value: emitPlanarRegionPrism(plan, depth) };
}
