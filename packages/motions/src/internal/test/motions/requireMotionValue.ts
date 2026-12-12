import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** Require the motion fixture's admitted value. */
export function requireMotionValue<T>(
  result: IAutoMovieResult<T, IAutoMovieMotionError, unknown>,
): T {
  if (!result.success)
    throw new Error(result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n"));
  return result.value;
}
