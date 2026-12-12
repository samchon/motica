import type { IAutoMoviePatternPoint } from "@automovie/interface";

import { intersectConvexPolygons } from "../planar-intersection/intersectConvexPolygons";

export function clipPatternPolygon(
  subject: readonly IAutoMoviePatternPoint[],
  clipper: readonly IAutoMoviePatternPoint[],
): IAutoMoviePatternPoint[] {
  return intersectConvexPolygons(
    subject.map((point: IAutoMoviePatternPoint): [number, number] => [
      point.u,
      point.v,
    ]),
    clipper.map((point: IAutoMoviePatternPoint): [number, number] => [
      point.u,
      point.v,
    ]),
  ).map(
    (point: [number, number]): IAutoMoviePatternPoint => ({
      u: point[0],
      v: point[1],
    }),
  );
}
