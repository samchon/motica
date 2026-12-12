import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { solidCycleWindingEnd } from "./solidCycleWindingEnd";

describe("solidCycleWindingEnd", () => {
  test("reads the whole turns between the start and the raw end", () => {
    assert.deepEqual(solidCycleWindingEnd([0, 4], [1, 0], 6), { u: 1, v: 0, turn: 1 });
    assert.deepEqual(solidCycleWindingEnd([0, 0], [1, 2], 6), { u: 1, v: 2, turn: -0 });
    assert.deepEqual(solidCycleWindingEnd([0, 0], [1, 5], 6), { u: 1, v: 5, turn: -1 });
  });
});
