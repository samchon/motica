import type {
  AutoMovieVector2Tuple,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/*
 * Actual source domains reject trials before calling original functions.
 */
export function constructionKnownPortChartPoint(
  field: IAutoMovieSolidSurface,
  point: AutoMovieVector2Tuple,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (
    field.domain !== undefined &&
    (point[0] < field.domain[0] || point[0] > field.domain[1])
  )
    return refuseGeometry("construction",
      "A known port map leaves its actual neighboring field domain.",
    );
  return { success: true, value: null };
}
