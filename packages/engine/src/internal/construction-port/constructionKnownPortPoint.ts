import type {
  AutoMovieVector2Tuple,
  IAutoMovieConstructionKnownPortSide,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { ConstructionKnownPortVector } from "./ConstructionKnownPortVector";
import { constructionKnownPortChartPoint } from "./constructionKnownPortChartPoint";

/*
 * Read one actual chart and preserve original field Point0 separately from its
 * total2.
 */
export function constructionKnownPortPoint(
  side: IAutoMovieConstructionKnownPortSide,
  u: number,
  v: number,
): IAutoMovieResult<ConstructionKnownPortVector, IAutoMovieGeometryError, null> {
  const chart: AutoMovieVector2Tuple = side.map.point(u, v);
  const admitted = constructionKnownPortChartPoint(side.field, chart);
  if (!admitted.success) return admitted;
  const point = side.field.point?.(chart[0], chart[1]);
  if (point !== undefined)
    return point.success ? { success: true, value: [...point.value] } : point;
  const sample = side.field.jet(chart[0], chart[1]);
  return sample.success ? { success: true, value: [...sample.value.p] } : sample;
}
