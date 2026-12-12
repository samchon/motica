import type { AutoMovieVector3Tuple, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { createConstructionProfileGridSame } from "./createConstructionProfileGridSame";

/**
 * Check that two pieces meet at one queried boundary.
 *
 * Claims nothing about equivalence over the whole domain.
 */
export function createConstructionProfileJoined(
  end: AutoMovieVector3Tuple,
  start: AutoMovieVector3Tuple,
  loop: string,
): IAutoMovieResult<null, IAutoMovieGeometryError> {
  if (!createConstructionProfileGridSame(end, start))
    return refuseGeometry(
      "construction",
      `Original loop ${loop} has a mismatched actual boundary query.`,
      { path: `loops.${loop}`, value: { end, start } },
    );
  return { success: true, value: null };
}
