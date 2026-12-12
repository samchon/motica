import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Report a declined charge or a scene's unavailable resident storage. */
export function refuseRecoverySceneBudget(
  resource: IAutoMovieRecoveryError.ISceneBudget["value"]["resource"],
  path: string,
  required: number,
  limit: number,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.ISceneBudget> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "recovery",
      kind: "scene-budget",
      severity: "error",
      path,
      value: { resource, required, limit },
      expected: "A nonnegative request within the remaining scene budget.",
      reason,
      fix: "Increase the declared scene budget or request less work.",
    }],
  };
}
