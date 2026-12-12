
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionProfileJoined } from "./createConstructionProfileJoined";

describe("createConstructionProfileJoined", () => {
  test("accepts ends within 32 ulps of their scale", () => {
    assert.ok(createConstructionProfileJoined([0, 1000, 0], [2 ** -47, 1000 * (1 + 2 ** -48), 0], "outer").success);
  });

  test("refuses a mismatched end, naming the loop", () => {
    const reading = createConstructionProfileJoined([0, 1, 0], [2 ** -46, 1, 0], "outer");
    assert.ok(!reading.success);
    assert.match(reading.errors[0]!.reason, /Original loop outer has a mismatched actual boundary query/);
  });
});
