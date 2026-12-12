import assert from "node:assert/strict";
import type { IAutoMovieArchetypeError, IAutoMovieError, IAutoMovieResult } from "@automovie/interface";

import { isArchetypeError } from "../seeded-parameters/isArchetypeError";

/** Read the sole authored failure of an unfurnished fixture. */
export function requireFurnishingRefusal<Value>(
  result: IAutoMovieResult<Value, IAutoMovieError, unknown>,
): IAutoMovieArchetypeError {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const finding = result.errors[0];
  assert.ok(isArchetypeError(finding));
  return finding;
}
