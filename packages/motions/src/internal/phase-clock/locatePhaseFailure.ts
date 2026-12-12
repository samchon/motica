import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

/** Locate each phase refusal without replacing an earlier measured witness. */
export function locatePhaseFailure(
  context: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return {
    ...failure,
    errors: failure.errors.map((finding: IAutoMovieMotionError): IAutoMovieMotionError => {
      const performer: string = finding.performer || context.subject;
      return {
        ...finding,
        performer,
        location: {
          ...finding.location,
          subject: finding.location?.subject ?? performer,
          filmTime: finding.location?.filmTime ?? context.offset,
        },
      };
    }),
  };
}
