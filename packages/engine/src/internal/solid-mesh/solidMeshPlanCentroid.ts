import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";

/**
 * Read a triangle's centroid, refusing one not strictly inside as rounded.
 *
 * A rounded boundary refuses rather than silently classifying the face.
 */
export function solidMeshPlanCentroid(
  points: readonly Readonly<AutoMovieVector2Tuple>[],
): IAutoMovieResult<Readonly<AutoMovieVector2Tuple>, IAutoMovieGeometryError, null> {
  const point: Readonly<AutoMovieVector2Tuple> = [
    points[0]![0] / 3 + points[1]![0] / 3 + points[2]![0] / 3,
    points[0]![1] / 3 + points[1]![1] / 3 + points[2]![1] / 3,
  ];
  return points.every(
    (corner: Readonly<AutoMovieVector2Tuple>, index: number): boolean =>
      orientSolidChart(corner, points[(index + 1) % 3]!, point) > 0,
  )
    ? { success: true, value: point }
    : refuseGeometry("mesh", "visibility triangle has no represented strict centroid", {
        path: "$input.points",
        value: points,
        expected: "A counterclockwise triangle with a strictly interior represented centroid.",
        fix: "Correct the winding or remove the collapsed triangle.",
      });
}
