import type { IAutoMovieGeometryError, IAutoMovieMeshSeparationQuery, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { triangleIndicesFailure } from "../mesh-topology/triangleIndicesFailure";
import { buildMeshSeparationQuery } from "./buildMeshSeparationQuery";

/**
 * Bind connectivity for successive resident snapshots.
 *
 * Each rebuild owns its coordinates and retains the source attachment seats.
 *
 * @see https://github.com/flexible-collision-library/fcl/blob/ae86ecde788086110f8a4cea54ae1949df8a21d3/include/fcl/geometry/bvh/BVH_model-inl.h#L594-L621
 */
export function prepareMeshSeparationQuery(
  vertexCount: number,
  indices: readonly number[],
  representation: "source" | "float32" = "source",
): IAutoMovieResult<
  (positions: readonly number[]) => IAutoMovieResult<IAutoMovieMeshSeparationQuery, IAutoMovieGeometryError, null>,
  IAutoMovieGeometryError,
  null
> {
  if (!Number.isSafeInteger(vertexCount) || vertexCount < 0)
    return refuseGeometry("mesh", "Mesh separation needs a nonnegative vertex count.", {
      path: "$input.vertexCount",
      value: vertexCount,
    });
  const owned: number[] = indices.slice();
  const failure = triangleIndicesFailure(owned, vertexCount, "Mesh separation");
  if (failure !== null) return failure;
  if (owned.length === 0)
    return refuseGeometry("mesh", "Mesh separation requires a nonempty resident surface.", {
      path: "$input.indices",
      value: indices,
    });
  return {
    success: true,
    value(positions: readonly number[]): IAutoMovieResult<IAutoMovieMeshSeparationQuery, IAutoMovieGeometryError, null> {
      if (positions.length !== 3 * vertexCount)
        return refuseGeometry("mesh", "Mesh separation needs the bound number of positions.", {
          path: "$input.positions",
          value: positions.length,
        });
      return buildMeshSeparationQuery(positions, owned, representation);
    },
  };
}
