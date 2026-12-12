import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";

/** Report a nonpositive prism depth before triangulation or emission. */
export function planarExtrusionDepthFailure(
  depth: number,
): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
  return depth <= 0
    ? refuseGeometry("mesh", "polygon extrusion depth must be > 0", {
        path: "$input.depth",
        value: depth,
      })
    : null;
}
