import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

/*
 * Absence means the declared zero displacement; present lift needs all actual
 * orders.
 */
export function constructionBoundaryLift(
  layer: IAutoMovieLoftChain.ILayer,
  order: number,
): IAutoMovieResult<readonly number[], IAutoMovieGeometryError, null> {
  const rows: (number[] | undefined)[] = [
    layer.lift,
    layer.liftSlopes,
    layer.liftCurvatures,
  ];
  if (rows.every((row: number[] | undefined): boolean => row === undefined))
    return { success: true, value: [0, 0, 0] };
  const result: number[] = [];
  for (const row of rows) {
    if (row === undefined || row.length !== order)
      return refuseGeometry("construction", "A shared native end needs actual complete lift2.");
    for (let q: number = 0; q < row.length; q++)
      if (row[q] !== row[0])
        return refuseGeometry("construction", "Different section orders do not support phase-dependent lift2.");
    result.push(row[0]!);
  }
  return { success: true, value: result };
}
