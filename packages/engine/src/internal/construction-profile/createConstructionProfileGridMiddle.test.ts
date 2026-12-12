
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionProfileGridMiddle } from "./createConstructionProfileGridMiddle";

describe("createConstructionProfileGridMiddle", () => {
  test("reads the midpoint of an interval", () => {
    assert.deepEqual(createConstructionProfileGridMiddle(1, 3), { success: true, value: 2 });
    assert.deepEqual(createConstructionProfileGridMiddle(-1, 0), { success: true, value: -0.5 });
  });

  test("refuses an interval with no representable interior point", () => {
    // 1 and its successor 1 + 2^-52 are adjacent binary64 values.
    for (const result of [
      createConstructionProfileGridMiddle(1, 1 + Number.EPSILON),
      createConstructionProfileGridMiddle(2, 2),
    ]) {
      assert.ok(!result.success);
      assert.match(result.errors[0]!.reason, /no representable interior subdivision/);
    }
  });
});
