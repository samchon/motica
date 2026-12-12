import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";

/*
 * The triangle from the point to a containing triangle's side `k`, published in
 * the cover it was located in: the point first at lift zero, the side's two
 * corners at their lifts relative to the point's sheet. Its orientation there
 * is the side's location sign, already exactly positive, and its three
 * represented corners are the located ones, so only the half-period span is
 * read.
 */
export function insertSolidMeshPointsSide(
  triangle: IAutoMovieSolidMeshPlan.ITriangle,
  hit: IInsertSolidMeshPointsHit,
  k: number,
  id: number,
  point: Readonly<AutoMovieVector2Tuple>,
  period: number | undefined,
  indexed: boolean,
): IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle, IAutoMovieGeometryError, null> {
  const next: number = (k + 1) % 3;
  const phases: number[] = [point[1], hit.chart[k]![1], hit.chart[next]![1]];
  const span: number = Math.max(...phases) - Math.min(...phases);
  if (
    period !== undefined &&
    (span > period / 2 || (indexed && span === period / 2))
  )
    return refuseGeometry("mesh", "interior split triangle spans half a period in its output cover");
  return {
    success: true,
    value: {
      vertices: [id, triangle.vertices[k]!, triangle.vertices[next]!],
      lifts: [
        0,
        triangle.lifts[k]! - hit.lift,
        triangle.lifts[next]! - hit.lift,
      ],
    },
  };
}
