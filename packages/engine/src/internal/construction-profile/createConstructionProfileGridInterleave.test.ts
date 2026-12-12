
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionProfileGridInterleave } from "./createConstructionProfileGridInterleave";

describe("createConstructionProfileGridInterleave", () => {
  test("puts each midpoint between its marks and keeps the marks", () => {
    assert.deepEqual(createConstructionProfileGridInterleave([0, 1, 3]), { success: true, value: [0, 0.5, 1, 2, 3] });
  });

  test("keeps a single mark alone", () => {
    assert.deepEqual(createConstructionProfileGridInterleave([4]), { success: true, value: [4] });
  });

  test("refuses adjacent marks with nothing between them", () => {
    const result = createConstructionProfileGridInterleave([0, 1, 1 + Number.EPSILON]);
    assert.ok(!result.success);
    assert.match(result.errors[0]!.reason, /no representable interior subdivision/);
  });
});
