import type {
  IAutoMoviePhysicalPlaybackError,
  IAutoMovieResult,
} from "@automovie/interface";
import assert from "node:assert/strict";

export function requirePhysicalPlaybackFixture<T>(
  result: IAutoMovieResult<T, IAutoMoviePhysicalPlaybackError, null>,
): T {
  assert.ok(
    result.success,
    result.success ? undefined : result.errors.map((error: IAutoMoviePhysicalPlaybackError): string => error.reason).join("\n"),
  );
  return result.value;
}
