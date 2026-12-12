import assert from "node:assert/strict";
import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

/** Read the first finding from a deliberately declined archetype fixture. */
export function requireArchetypeFinding(
  result: IAutoMovieResult<unknown, IAutoMovieArchetypeError>,
): IAutoMovieArchetypeError {
  assert(!result.success);
  const finding: IAutoMovieArchetypeError | undefined = result.errors[0];
  assert(finding !== undefined);
  return finding;
}
