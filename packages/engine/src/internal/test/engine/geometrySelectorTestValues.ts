import assert from "node:assert/strict";
import type { IAutoMovieGeometryQuery } from "@automovie/interface";

import { geometrySelectorTestAsk as ask } from "./geometrySelectorTestAsk";


/** Read measurement values and refuse an unexpected result kind. */
export function geometrySelectorTestValues(
  request: IAutoMovieGeometryQuery,
): Record<string, number | string | boolean> {
  const result = ask(request);
  assert.ok(result.success && result.value.kind === "measurement");
  return result.value.values;
}
