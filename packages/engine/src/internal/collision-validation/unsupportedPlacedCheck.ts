import type {
  IAutoMovieConstraintError,
  IAutoMoviePlacedContinuityResultUnsupported,
  IAutoMovieResult,
} from "@automovie/interface";

/** Report a placed check whose authoritative observation is unavailable. */
export function unsupportedPlacedCheck(
  path: string,
  observation: string,
): IAutoMovieResult.IFailure<
  IAutoMoviePlacedContinuityResultUnsupported,
  IAutoMovieConstraintError
> {
  return {
    success: false,
    value: { type: "unsupported" },
    errors: [
      {
        domain: "constraint",
        kind: "coverage",
        severity: "error",
        path,
        value: undefined,
        expected: observation,
        reason: "The authoritative placed observation is unavailable.",
        fix: "Supply the placed observation from the source responsible for this check.",
      },
    ],
  };
}
