
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { createConstructionProfileInterval } from "./createConstructionProfileInterval";

describe("createConstructionProfileInterval", () => {
  test("accepts an increasing interval", () => {
    assert.equal(createConstructionProfileInterval({ start: 0, end: 1 }), true);
    assert.equal(createConstructionProfileInterval({ start: -3, end: -2 }), true);
  });

  test("refuses a collapsed or reversed clock", () => {
    assert.equal(createConstructionProfileInterval({ start: 1, end: 1 }), false);
    assert.equal(createConstructionProfileInterval({ start: 2, end: 1 }), false);
  });

  test("refuses a width whose subtraction overflows", () => {
    assert.equal(createConstructionProfileInterval({ start: -Number.MAX_VALUE, end: Number.MAX_VALUE }), false);
  });
});
