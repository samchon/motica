import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/** Read an interval's representable interior midpoint. */
export function createConstructionProfileGridMiddle(
  a: number,
  b: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const value: number = a + (b - a) / 2;
  if (value <= a || value >= b)
    return refuseGeometry(
      "mesh",
      "Original profile grid has no representable interior subdivision.",
      { path: "profile.grid.interval", value: { start: a, end: b } },
    );
  return { success: true, value };
}
