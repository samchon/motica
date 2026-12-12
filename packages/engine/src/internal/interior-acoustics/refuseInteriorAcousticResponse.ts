import type {
  IAutoMovieConstraintError,
  IAutoMovieProductionAcousticResponse,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report an unconsumed response with the room path when it is known. */
export function refuseInteriorAcousticResponse(
  type: IAutoMovieProductionAcousticResponse.IUnavailable["type"],
  path: IAutoMovieProductionAcousticResponse.IUnavailable["path"],
  inputPath: string,
  observed: unknown,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<IAutoMovieProductionAcousticResponse.IUnavailable, IAutoMovieConstraintError> {
  return {
    success: false,
    value: { type, path },
    errors: [
      {
        domain: "constraint",
        kind: "coverage",
        severity: "error",
        path: inputPath,
        value: observed,
        expected: "An admitted, bounded response for the source and listener",
        reason,
        fix,
      },
    ],
  };
}
