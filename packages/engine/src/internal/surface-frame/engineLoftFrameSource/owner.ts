import type {
  IAutoMovieGeometryError,
  IAutoMovieLoftChain,
  IAutoMovieResult,
  IAutoMovieViewAxis,
} from "@automovie/interface";

import { validate } from "./validate";

/**
 * Validate both explicit records of a span.
 *
 * Distinguishes a common source from a mixed-source boundary.
 */
export function owner(
  a: IAutoMovieLoftChain.ILayer,
  b: IAutoMovieLoftChain.ILayer,
): IAutoMovieResult<IAutoMovieViewAxis.IAxis | null, IAutoMovieGeometryError, null> {
  const first = validate(a);
  if (!first.success) return first;
  const second = validate(b);
  if (!second.success) return second;
  return {
    success: true,
    value: a.frameSource !== undefined &&
      b.frameSource !== undefined &&
      a.frameSource.axis === b.frameSource.axis
      ? a.frameSource.axis
      : null,
  };
}
