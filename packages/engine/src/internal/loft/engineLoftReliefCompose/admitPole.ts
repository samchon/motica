import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";

/** Require a collapsed pole's relief to vanish to first order. */
export function admitPole(
  height: readonly number[],
  collapsed: boolean,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (collapsed && height.some((x: number): boolean => x !== 0))
    return refuseGeometry(
      "surface",
      "A deformed pole has no retained collapsed cap value.",
      { path: "$input.relief", value: height },
    );
  return { success: true, value: null };
}
