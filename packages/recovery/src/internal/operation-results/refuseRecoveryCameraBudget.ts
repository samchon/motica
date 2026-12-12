import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Record the demand at the first camera operation that exceeded its budget. */
export function refuseRecoveryCameraBudget(
  path: string,
  required: number,
  limit: number,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.ICameraBudget> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "recovery",
      kind: "camera-budget",
      severity: "error",
      path,
      value: { required, limit },
      expected: "The requested observations and comparisons fit the camera budget.",
      reason,
      fix: "Increase this ceiling or reduce the number of observations.",
    }],
  };
}
