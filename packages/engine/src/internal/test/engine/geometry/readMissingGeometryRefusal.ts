import assert from "node:assert/strict";

import type { IAutoMovieResult } from "@automovie/interface";

import { readGeometryRefusal } from "./readGeometryRefusal";

/** Read the exact cause of a refusal that produced no usable value. */
export function readMissingGeometryRefusal(result: IAutoMovieResult<unknown>): string {
  const reason: string = readGeometryRefusal(result);
  assert.equal(result.value, null);
  return reason;
}
