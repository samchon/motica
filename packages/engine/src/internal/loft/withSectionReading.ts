import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/** Pass an admitted value to the next stage, preserving its findings. */
export function withSectionReading<T, U>(
  result: IAutoMovieResult<T, IAutoMovieGeometryError, null>,
  read: (value: T) => IAutoMovieResult<U, IAutoMovieGeometryError, null>,
): IAutoMovieResult<U, IAutoMovieGeometryError, null> {
  if (!result.success) return result;
  const next: IAutoMovieResult<U, IAutoMovieGeometryError, null> = read(result.value);
  return result.warnings === undefined
    ? next
    : { ...next, warnings: [...result.warnings, ...(next.warnings ?? [])] };
}
