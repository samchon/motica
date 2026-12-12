import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/** Find incomplete triangles or an index outside the resident vertex range. */
export function triangleIndicesFailure(
  indices: readonly number[],
  vertices: number,
  label: string,
): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
  if (indices.length % 3 !== 0)
    return refuseGeometry("mesh", `${label} needs triangle indices in threes`, {
      path: "$input.indices",
      value: indices.length,
    });
  for (let at: number = 0; at < indices.length; ++at) {
    const index: number = indices[at]!;
    if (Math.trunc(index) !== index || index < 0 || index >= vertices)
      return refuseGeometry("mesh", `${label} indexes a vertex the mesh does not carry`, {
        path: `$input.indices[${at}]`,
        value: index,
      });
  }
  return null;
}
