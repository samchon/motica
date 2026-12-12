import type {
  IAutoMovieGeometry,
  IAutoMovieGeometryError,
  IAutoMovieRealizeGeometry,
  IAutoMovieResult,
} from "@automovie/interface";

import { realizeBicubicAtlas64 } from "../bicubic-atlas/realizeBicubicAtlas64";
import { tessellateToMesh } from "./tessellateToMesh";

/** Resolve a mesh, primitive or atlas while retaining usable partial geometry. */
export function realizeGeometryResult(
  geometry: IAutoMovieGeometry,
): IAutoMovieResult<
  IAutoMovieRealizeGeometry.IResult,
  IAutoMovieGeometryError,
  IAutoMovieRealizeGeometry.IResult | null
> {
  switch (geometry.type) {
    case "primitive":
      return {
        success: true,
        value: { mesh: tessellateToMesh(geometry.shape), complete: true, diagnostics: [] },
      };
    case "mesh":
      return { success: true, value: { mesh: geometry.mesh, complete: true, diagnostics: [] } };
    case "bicubic-atlas":
      return realizeBicubicAtlas64(geometry);
    default:
      throw new Error("Unknown public geometry recipe");
  }
}
