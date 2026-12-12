import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

/** Add the containing operation to each finding without losing its evidence. */
export function mapGeometryFailureReason(
  failure: IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>,
  describe: (reason: string) => string,
): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
  return {
    ...failure,
    errors: failure.errors.map((error) => ({ ...error, reason: describe(error.reason) })),
  };
}
