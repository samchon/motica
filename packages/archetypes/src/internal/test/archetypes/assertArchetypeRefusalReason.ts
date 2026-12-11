import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";

/** Check a refused recipe's original finding and absence of a usable value. */
export function assertArchetypeRefusalReason(
  result: IAutoMovieResult<unknown, IAutoMovieError, null>,
  reason: RegExp,
  label?: string,
): void {
  assert.equal(result.success, false, label);
  assert.equal(result.value, null, label);
  const finding: IAutoMovieError | undefined = result.errors[0];
  assert.ok(finding, label);
  assert.equal(finding.domain, "archetype", label);
  assert.equal(finding.severity, "error", label);
  assert.match(finding.path, /^\$input\./, label);
  assert.match(finding.reason, reason, label);
}
