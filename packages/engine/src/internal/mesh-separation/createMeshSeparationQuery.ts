import type {
  IAutoMovieGeometryError,
  IAutoMovieMesh,
  IAutoMovieMeshSeparationQuery,
  IAutoMovieResult,
} from "@automovie/interface";

import { admitTriangleIndicesOf } from "../mesh-topology/admitTriangleIndicesOf";
import { buildMeshSeparationQuery } from "./buildMeshSeparationQuery";

/**
 * Build a query against a copied resident mesh.
 *
 * Float32 mode rounds the measured coordinates and keeps the source attachment seats.
 * Both representations keep the original triangle ordinals.
 */
export function createMeshSeparationQuery(
  mesh: IAutoMovieMesh,
  representation: "source" | "float32" = "source",
): IAutoMovieResult<IAutoMovieMeshSeparationQuery, IAutoMovieGeometryError, null> {
  const indices = admitTriangleIndicesOf(mesh, "Mesh separation");
  if (!indices.success) return indices;
  return buildMeshSeparationQuery(mesh.positions, indices.value, representation);
}
