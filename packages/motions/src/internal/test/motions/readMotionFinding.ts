import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";

/** Read the first structured refusal from a deliberately declined fixture. */
export function readMotionFinding(result: IAutoMovieResult<unknown, IAutoMovieMotionError>): IAutoMovieMotionError {
  assert.ok(!result.success);
  const finding: IAutoMovieMotionError | undefined = result.errors[0];
  assert.ok(finding !== undefined);
  return finding;
}
