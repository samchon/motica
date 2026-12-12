import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieViewConic } from "@automovie/interface";

import type { Direction } from "../Direction";
import { cartesian } from "../cartesian";
import { towards } from "../towards";

/**
 * Read a ray's direction with exact quarter rotations.
 *
 * The native inverse has already restored its reflection.
 */
export function direction(
  ray: IAutoMovieViewConic.IRay,
): IAutoMovieResult<Direction, IAutoMovieGeometryError, null> {
  return towards(cartesian(ray));
}
