import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { isOnSolidChartSegment } from "../solid-construction/isOnSolidChartSegment";
import { solidMeshConstraintsImages } from "./solidMeshConstraintsImages";

export function solidMeshConstraintsContains(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  segments: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  point: Readonly<AutoMovieVector2Tuple>,
  period?: number,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  if (point.length !== 2 || (period !== undefined && period <= 0))
    return refuseGeometry("mesh", "constraint membership needs coordinates and a positive period");
  for (const segment of segments) {
    const a: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.a,
    );
    const stored: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      segment.b,
    );
    if (
      a === undefined ||
      stored === undefined ||
      (period === undefined && segment.turn !== 0)
    )
      return refuseGeometry("mesh", "constraint membership has an unavailable endpoint or invalid turn");
    const b: Readonly<AutoMovieVector2Tuple> = [
      stored[0],
      stored[1] + segment.turn * (period ?? 0),
    ];
    const shifts: number[] = solidMeshConstraintsImages(
      point[1],
      a[1],
      b[1],
      period,
    );
    for (const lift of shifts) {
      const lifted: Readonly<AutoMovieVector2Tuple> = [
        point[0],
        point[1] + lift * (period ?? 0),
      ];
      if (isOnSolidChartSegment(a, b, lifted))
        return { success: true, value: true };
    }
  }
  return { success: true, value: false };
}
