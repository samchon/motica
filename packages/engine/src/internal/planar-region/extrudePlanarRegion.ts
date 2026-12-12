import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMoviePlanarRegionExtrusion,
  IAutoMovieResult,
} from "@automovie/interface";

import { emitPlanarRegionPrism } from "./emitPlanarRegionPrism";
import { planarExtrusionDepthFailure } from "./planarExtrusionDepthFailure";
import { triangulateRegion } from "./triangulateRegion";

/** Triangulate the contours and emit a closed prism at the admitted depth. */
export function extrudePlanarRegion(
  input: IAutoMoviePlanarRegionExtrusion,
): IAutoMovieResult<IAutoMovieMesh, IAutoMovieGeometryError, null> {
  const failure = planarExtrusionDepthFailure(input.depth);
  if (failure !== null) return failure;
  const triangulated = triangulateRegion(input.outer, input.holes ?? [], "polygon");
  if (!triangulated.success) return triangulated;
  return { success: true, value: emitPlanarRegionPrism(triangulated.value, input.depth) };
}
