import assert from "node:assert/strict";
import { test } from "vitest";
import { readMissingGeometryRefusal } from "../../test/engine/geometry/readMissingGeometryRefusal";
import { NUMBER } from "../engineConicFieldJet/NUMBER";
import { create } from "./create";
import { prepare } from "./prepare";

test("creates no replacement end for equal own and shared curvature", (): void => {
  // Shoulder 0.5 has weight 1, so the own curvature is 2 / (2 * 3 * 3).
  assert.deepEqual(prepare(NUMBER, 2, 3, 0.5, 1 / 9), { success: true, value: null });
});

test("refuses a nonpositive shared curvature with the end's reason", (): void => {
  assert.equal(
    readMissingGeometryRefusal(create(2, 3, 0.5, 0)),
    "G2 conic end needs positive extents/curvatures and shared curvature no greater than own",
  );
});
