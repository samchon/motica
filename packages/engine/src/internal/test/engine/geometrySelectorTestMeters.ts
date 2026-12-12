import assert from "node:assert/strict";
import type { IAutoMovieGeometryQuery } from "@automovie/interface";

import { geometrySelectorTestAsk as ask } from "./geometrySelectorTestAsk";


/** Read a distance query and refuse an unexpected result kind. */
export function geometrySelectorTestMeters(
  request: IAutoMovieGeometryQuery,
): number {
  const result = ask(request);
  assert.ok(result.success && result.value.kind === "distance");
  return result.value.meters;
}
