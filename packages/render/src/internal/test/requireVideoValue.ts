import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";

/** Read a successful video value and report its typed findings on failure. */
export function requireVideoValue<T>(result: IAutoMovieResult<T, IAutoMovieError, unknown>): T {
  assert.equal(result.success, true, result.success ? undefined : result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
