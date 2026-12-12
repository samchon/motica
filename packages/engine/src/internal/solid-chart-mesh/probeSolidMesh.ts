import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshIncidence,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { probeSolidMeshCorridor } from "./probeSolidMeshCorridor";

export function probeSolidMesh(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  walk: IAutoMovieSolidMeshIncidence.IWalk,
  period: number | undefined,
): IAutoMovieResult<Readonly<AutoMovieVector2Tuple>, IAutoMovieGeometryError, null> {
  const count: number = walk.vertices.length;
  if (count === 0)
    return refuseGeometry("mesh", "visibility has an empty boundary walk");
  for (let k: number = 0; k < count; k++) {
    // Edge k from the walk's k-th vertex to the next, read in the cover image where the k-th vertex is unlifted.
    const next: number = (k + 1) % count;
    const turn: number =
      (next === 0 ? walk.winding : walk.lifts[next]!) - walk.lifts[k]!;
    const found: IAutoMovieResult<Readonly<AutoMovieVector2Tuple> | null, IAutoMovieGeometryError, null> =
      probeSolidMeshCorridor(
        vertices,
        edges,
        { a: walk.vertices[k]!, b: walk.vertices[next]!, turn },
        period,
      );
    if (!found.success) return found;
    const point: Readonly<AutoMovieVector2Tuple> | null = found.value;
    if (point !== null)
      return {
        success: true,
        value:
          k === 0 || walk.lifts[k] === 0
            ? point
            : [point[0], point[1] + walk.lifts[k]! * (period ?? 0)],
      };
  }
  return refuseGeometry("mesh", "visibility left-side probe has no admitted represented corridor");
}
