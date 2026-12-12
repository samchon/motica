import type {
  IAutoMovieMesh,
  IAutoMovieMeshCrossing,
  IAutoMovieMeshCrossingOptions,
  IAutoMovieMeshQueryHierarchy,
} from "@automovie/interface";

import { collectSpatialQueryCandidates } from "../mesh-query-hierarchy/collectSpatialQueryCandidates";
import type { IMeshCrossingTriangle } from "./IMeshCrossingTriangle";
import { coplanarTrianglesOverlap } from "./coplanarTrianglesOverlap";
import { indexMeshCrossingTriangles } from "./indexMeshCrossingTriangles";
import { trianglesPierce } from "./trianglesPierce";

/**
 * Walk the same candidates and predicates for a full census or one witness.
 */
export function measureMeshCrossings(
  hierarchy:
    | IAutoMovieMeshQueryHierarchy<IMeshCrossingTriangle>
    | undefined,
  cell: number,
  first: IAutoMovieMesh,
  options: IAutoMovieMeshCrossingOptions | undefined,
  stopAtFirst: boolean,
): IAutoMovieMeshCrossing[] {
  const allPairs: boolean = options?.allPairs === true;
  const tolerance: number = options?.interiorTolerance ?? 0;
  if (tolerance < 0 || tolerance >= 0.5)
    throw new Error("Mesh crossing interior tolerance needs a [0, 0.5) value.");
  const ours: IMeshCrossingTriangle[] =
    indexMeshCrossingTriangles(first);
  if (ours.length === 0 || hierarchy === undefined) return [];
  const acceptTransverse: IAutoMovieMeshCrossingOptions["acceptTransversePoint"] =
    options?.acceptTransversePoint;
  const crossings: IAutoMovieMeshCrossing[] = [];
  for (const triangle of ours) {
    const candidates: IMeshCrossingTriangle[] =
      collectSpatialQueryCandidates(
        hierarchy,
        triangle,
        cell,
        "overlap",
      );
    let pierced: IMeshCrossingTriangle | undefined;
    let flat: IMeshCrossingTriangle | undefined;
    for (const candidate of candidates) {
      if (
        trianglesPierce(
          triangle.corners,
          candidate.corners,
          tolerance,
          acceptTransverse === undefined
            ? undefined
            : (point: readonly number[]): boolean =>
                acceptTransverse(point, triangle.ordinal, candidate.ordinal),
        )
      ) {
        if (stopAtFirst)
          return [
            {
              triangle: triangle.ordinal,
              other: candidate.ordinal,
              coplanar: false,
            },
          ];
        if (allPairs) {
          crossings.push({
            triangle: triangle.ordinal,
            other: candidate.ordinal,
            coplanar: false,
          });
          continue;
        }
        pierced = candidate;
        break;
      }
      if (allPairs || stopAtFirst) {
        if (coplanarTrianglesOverlap(triangle.corners, candidate.corners)) {
          if (stopAtFirst)
            return [
              {
                triangle: triangle.ordinal,
                other: candidate.ordinal,
                coplanar: true,
              },
            ];
          crossings.push({
            triangle: triangle.ordinal,
            other: candidate.ordinal,
            coplanar: true,
          });
        }
      } else if (
        flat === undefined &&
        coplanarTrianglesOverlap(triangle.corners, candidate.corners)
      )
        flat = candidate;
    }
    if (allPairs) continue;
    const witness: IMeshCrossingTriangle | undefined = pierced ?? flat;
    if (witness !== undefined)
      crossings.push({
        triangle: triangle.ordinal,
        other: witness.ordinal,
        coplanar: pierced === undefined,
      });
  }
  return crossings;
}
