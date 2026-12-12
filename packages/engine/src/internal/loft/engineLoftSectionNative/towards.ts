import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type { Direction } from "./Direction";

/** Read the admitted direction of an arc point. */
export function towards(
  point: readonly [number, number],
): IAutoMovieResult<Direction, IAutoMovieGeometryError, null> {
  const size: number = Math.hypot(point[0], point[1]);
  if (size <= 0)
    return refuseGeometry(
      "surface",
      "The native primal point has no positive norm.",
      { path: "$input.point", value: point },
    );
  const radial: [number, number] = [point[0] / size, point[1] / size];
  return {
    success: true,
    value: { p: [point[0], point[1]], radial, turn: [-radial[1], radial[0]] },
  };
}
