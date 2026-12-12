import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

/** Require a published archetype finding with the expected authored facts. */
export function assertArchetypeRefused(
  result: IAutoMovieResult<unknown, IAutoMovieArchetypeError>,
  expected: Partial<IAutoMovieArchetypeError> = {},
  label?: string,
): void {
  assert.equal(result.success, false, label);
  assert.ok(
    result.errors.some((error) =>
      error.domain === "archetype" &&
      Object.entries(expected).every(([key, value]) =>
        isDeepStrictEqual(Reflect.get(error, key), value),
      ),
    ),
    label ?? JSON.stringify(result.errors),
  );
}
