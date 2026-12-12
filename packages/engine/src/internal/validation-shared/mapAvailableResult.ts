import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

/** Transform an admitted value or usable partial value while retaining its findings. */
export function mapAvailableResult<From, To, Finding extends IAutoMovieError>(
  result: IAutoMovieResult<From, Finding, From | null>,
  map: (value: From) => To,
): IAutoMovieResult<To, Finding, To | null> {
  if (result.success) return { ...result, value: map(result.value) };
  return { ...result, value: result.value === null ? null : map(result.value) };
}
