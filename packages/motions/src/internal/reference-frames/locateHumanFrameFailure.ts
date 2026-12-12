import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

/** Supply a frame finding's actor and sample second when its source has neither. */
export function locateHumanFrameFailure(
  failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  performer: string,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return {
    ...failure,
    errors: failure.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => {
      const subject: string = error.location?.subject ?? (error.performer || performer);
      return {
        ...error,
        performer: error.performer || performer,
        location: {
          ...error.location,
          ...(subject === "" ? {} : { subject }),
          filmTime: error.location?.filmTime ?? filmTime,
        },
      };
    }),
  };
}
