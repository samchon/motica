
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionProfileGridSame } from "./createConstructionProfileGridSame";

describe("createConstructionProfileGridSame", () => {
  test("accepts readings within 32 ulps of scale", () => {
    // Near zero the scale is 1: 32 * 2^-52 = 2^-47.
    assert.equal(createConstructionProfileGridSame([0, 1000, -1], [2 ** -47, 1000 * (1 + 2 ** -48), -1]), true);
  });

  test("refuses the first reading past the budget", () => {
    assert.equal(createConstructionProfileGridSame([0, 0, 0], [0, 2 ** -46, 0]), false);
    assert.equal(createConstructionProfileGridSame([1000, 0, 0], [1000 * (1 + 2 ** -45), 0, 0]), false);
  });
});
