import assert from "node:assert/strict";
import type { IAutoMovieMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

/** Require the admitted result of a trajectory fixture. */
export function requireTrajectoryValue<T, F>(
  result: IAutoMovieResult<T, IAutoMovieMotionTrajectory.IError, F>,
): T {
  if (!result.success) assert.fail(result.errors.map((error) => error.reason).join("\n"));
  return result.value;
}
