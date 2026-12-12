import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Report the resource limit that prevented admission of a feasible camera fit. */
export function refuseRecoveryFeasibleCapacity(
  resource: IAutoMovieRecoveryError.IFeasibleCapacity["value"]["resource"],
  path: string,
  required: number,
  limit: number,
  expected: string = "Enough declared capacity to admit the measured demand.",
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IFeasibleCapacity> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "recovery",
      kind: "feasible-capacity",
      severity: "error",
      path,
      value: { resource, required, limit },
      expected,
      reason: `camera-feasible-capacity: ${resource}`,
      fix: "Increase the declared capacity or reduce the requested fitting population.",
    }],
  };
}
