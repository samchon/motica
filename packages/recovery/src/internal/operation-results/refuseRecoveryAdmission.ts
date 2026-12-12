import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Refuse authored recovery data at its source and preserve the observed value. */
export function refuseRecoveryAdmission(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError.IAdmission> {
  return {
    success: false,
    value: null,
    errors: [{ domain: "recovery", kind: "admission", severity: "error", path, value, expected, reason, fix }],
  };
}
