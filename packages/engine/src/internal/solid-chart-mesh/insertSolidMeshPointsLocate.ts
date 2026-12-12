import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";
import { orientSolidChart } from "./orientSolidChart";

/*
 * Locate every incident triangle by exact edge signs in the point's own cover:
 * the point keeps its stored phase and each corner is read at its lift relative
 * to the point's sheet in that triangle. A corner's represented phase there
 * depends only on its identity and that relative lift, so two triangles that
 * meet the point in one sheet read a shared side at the same two represented
 * points.
 */
export function insertSolidMeshPointsLocate(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  triangles: readonly IAutoMovieSolidMeshPlan.ITriangle[],
  point: Readonly<AutoMovieVector2Tuple>,
  period: number | undefined,
): IAutoMovieResult<IInsertSolidMeshPointsHit[], IAutoMovieGeometryError, null> {
  const hits: IInsertSolidMeshPointsHit[] = [];
  for (let index: number = 0; index < triangles.length; index++) {
    const triangle: IAutoMovieSolidMeshPlan.ITriangle = triangles[index]!;
    const first: number =
      vertices.get(triangle.vertices[0]!)![1] +
      triangle.lifts[0]! * (period ?? 0);
    const nearest: number =
      period === undefined ? 0 : Math.round((first - point[1]) / period);
    const images: number[] =
      period === undefined ? [0] : [nearest - 1, nearest, nearest + 1];
    let contained: boolean = false;
    for (const lift of images) {
      const chart: Readonly<AutoMovieVector2Tuple>[] = triangle.vertices.map(
        (id: number, k: number): Readonly<AutoMovieVector2Tuple> => [
          vertices.get(id)![0],
          vertices.get(id)![1] + (triangle.lifts[k]! - lift) * (period ?? 0),
        ],
      );
      const signs: [number, number, number] = [
        orientSolidChart(chart[0]!, chart[1]!, point),
        orientSolidChart(chart[1]!, chart[2]!, point),
        orientSolidChart(chart[2]!, chart[0]!, point),
      ];
      if (signs.some((sign: number): boolean => sign < 0)) continue;
      if (contained)
        return refuseGeometry("mesh", "interior point has ambiguous periodic triangle occurrences");
      if (signs.filter((sign: number): boolean => sign === 0).length > 1)
        return refuseGeometry("mesh", "interior point coincides with another authoritative vertex");
      hits.push({ index, lift, signs, chart });
      contained = true;
    }
  }
  return { success: true, value: hits };
}
