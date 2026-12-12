import assert from "node:assert/strict";
import type { IAutoMovieRecoveryError, IAutoMovieResult } from "@automovie/interface";

/** Check an input refusal before recovery could produce any usable value. */
export function assertRecoveryAdmissionFailure(
  result: IAutoMovieResult<unknown, IAutoMovieRecoveryError.IAdmission, null>,
  reason: RegExp,
  label?: string,
): void {
  assert.ok(!result.success, label);
  assert.equal(result.value, null, label);
  assert.equal(result.errors[0]!.kind, "admission", label);
  assert.match(result.errors[0]!.reason, reason, label);
}
