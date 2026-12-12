import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";

/** Read a typed capture refusal while checking that no plan was admitted. */
export function captureRefusalReason(
  result: IAutoMovieResult<unknown, IAutoMovieError, null>,
): string {
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  return result.errors.map(({ reason }) => reason).join("\n");
}
