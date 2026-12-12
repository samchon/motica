import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieLoftRelief,
  IAutoMovieResult,
} from "@automovie/interface";

import { bearing } from "./bearing";
import { direction } from "./direction";

/** Read the direction a relief displaces along at a station and phase. */
export function along(
  relief: IAutoMovieLoftRelief,
  s: number,
  t: number,
): IAutoMovieResult<AutoMovieVector3Tuple, IAutoMovieGeometryError, null> {
  if (relief.bearing === undefined)
    return { success: true, value: direction(relief, t)[0] };
  const field: ReturnType<typeof bearing> = bearing(relief, s, t);
  return field.success ? { ...field, value: field.value.direction } : field;
}
