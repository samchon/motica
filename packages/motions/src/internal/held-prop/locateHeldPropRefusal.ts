import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** Use the contact instant when the geometry solver has no clock of its own. */
export function locateHeldPropRefusal(
  refusal: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  function locate(finding: IAutoMovieMotionError): IAutoMovieMotionError {
    return finding.location?.filmTime === undefined
      ? { ...finding, location: { ...finding.location, filmTime } }
      : finding;
  }
  return {
    ...refusal,
    errors: refusal.errors.map(locate),
    warnings: refusal.warnings?.map(locate),
  };
}
