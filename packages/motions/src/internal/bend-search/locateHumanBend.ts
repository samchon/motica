import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/** Locate a geometric elbow finding at its requested wrist and film second. */
export function locateHumanBend(
  result: IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
  context: IAutoMovieMotionHumanActionContext,
  time: number,
  point: IAutoMovieVector3,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  function locate(error: IAutoMovieMotionError): IAutoMovieMotionError {
    return {
      ...error,
      performer: context.subject,
      location: {
        ...error.location,
        subject: context.subject,
        filmTime: context.offset + time,
        point,
      },
    };
  }
  const placed: typeof result = result.success
    ? result
    : { ...result, errors: result.errors.map(locate) };
  return result.warnings === undefined
    ? placed
    : { ...placed, warnings: result.warnings.map(locate) };
}
