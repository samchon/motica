import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { solidMeshWriteOutward } from "./solidMeshWriteOutward";

export function solidMeshWriteFacing(
  mesh: IAutoMovieSolidMesh.IMesh,
  surface: IAutoMovieSolidSurface,
  triangle: Readonly<AutoMovieVector3Tuple>,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  const result: AutoMovieVector3Tuple = [0, 0, 0];
  for (const vertex of triangle) {
    const out = solidMeshWriteOutward(
      surface,
      mesh.coordinates[3 * vertex + 1]!,
      mesh.coordinates[3 * vertex + 2]!,
    );
    if (!out.success) return out;
    const length: number = AutoMovieEngineSolidVector.norm(out.value);
    if (length > 0)
      for (let k: number = 0; k < 3; k++)
        result[k] = result[k]! + out.value[k]! / length;
  }
  return { success: true, value: result };
}
