import { readGeometryFailureReason } from "../../../geometry-result/readGeometryFailureReason";
import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/** Require the geometry that the fixture should admit. */
export function requireGeometryValue<T>(
  result: IAutoMovieResult<T, IAutoMovieGeometryError, unknown>,
): T {
  if (!result.success) throw new Error(readGeometryFailureReason(result));
  return result.value;
}
