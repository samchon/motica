import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/**
 * A calibrated skeleton or an admitted construction owns a total chart at
 * the samples it publishes. A missing point there invalidates that structure.
 * Preserve the complete producer record for the owner of the broken chart.
 */
export function humanCalibratedValue<T>(
  result: IAutoMovieResult<T, IAutoMovieGeometryError, null>,
): T {
  if (result.success) return result.value;
  throw new AggregateError(
    result.errors,
    "An admitted Human chart has no sample at its published address.",
    { cause: result },
  );
}
