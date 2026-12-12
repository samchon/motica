import assert from "node:assert/strict";
import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

/** Assert that the complete building piece is unavailable for the given reason. */
export function assertBuildingRefusal<Value>(
  result: IAutoMovieResult<Value, IAutoMovieError, null>,
  reason: RegExp,
): void {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.match(result.errors[0]!.reason, reason);
}
