import type { IAutoMovieError, IAutoMovieResult } from "@automovie/interface";
import assert from "node:assert/strict";

/** Require a success in a scene check that expects an admitted input. */
export function requireSceneResult<T>(
  result: IAutoMovieResult<T, IAutoMovieError, unknown>,
): T {
  assert(result.success, !result.success
    ? result.errors.map(({ path, reason }) => `${path}: ${reason}`).join("\n")
    : undefined);
  return result.value;
}
