import type { IAutoMovieGeometryError, IAutoMovieMesh, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { triangleIndicesFailure } from "./triangleIndicesFailure";

/**
 * Read admitted triangle indices in mesh order.
 *
 * An unindexed mesh uses consecutive vertices. Indexed meshes keep their array
 * identity. Coordinate finiteness is checked by the consumer when needed.
 */
export function admitTriangleIndicesOf(
  mesh: IAutoMovieMesh,
  label: string,
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  if (mesh.positions.length % 3 !== 0)
    return refuseGeometry("mesh", `${label} needs positions in whole xyz triples`, {
      path: "$input.positions",
      value: mesh.positions.length,
    });
  const vertices: number = mesh.positions.length / 3;
  const indices: number[] =
    mesh.indices ??
    Array.from(
      { length: vertices },
      (_: unknown, index: number): number => index,
    );
  const failure = triangleIndicesFailure(indices, vertices, label);
  return failure ?? { success: true, value: indices };
}
