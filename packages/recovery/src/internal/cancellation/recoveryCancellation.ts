import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Report the checkpoint at which the caller stopped recovery. */
export function recoveryCancellation(
  phase: string,
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.ICancelled> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "recovery",
      kind: "cancelled",
      severity: "error",
      path: phase,
      value: null,
      expected: "Permission to continue the requested recovery operation.",
      reason: `Recovery cancelled at ${phase}`,
      fix: "Restart recovery when it can run to completion.",
    }],
  };
}
