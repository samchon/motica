import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { ordered } from "./ordered";

describe("ordered", () => {
  test("admits the instants in order, with the reach and back on their neighbours", () => {
    assert.equal(ordered({ reach: 0.2, start: 0.5, end: 1.5, back: 1.8 }).success, true);
    assert.equal(ordered({ reach: 0.5, start: 0.5, end: 1.5, back: 1.5 }).success, true);
  });

  test("refuses each instant out of order on its own axis with its feasible range", () => {
    for (const [at, axis, value, minimum, maximum] of [
      [{ reach: 0.6, start: 0.5, end: 1.5, back: 1.8 }, "reach", 0.6, null, 0.5],
      [{ reach: 0.2, start: 0.5, end: 0.5, back: 1.8 }, "to", 0.5, 0.5, null],
      [{ reach: 0.2, start: 0.5, end: 0.4, back: 1.8 }, "to", 0.4, 0.5, null],
      [{ reach: 0.2, start: 0.5, end: 1.5, back: 1.4 }, "back", 1.4, 1.5, null],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(ordered(at));
      assert.equal(refusal.kind, "parameter");
      assert.equal(refusal.axis, axis);
      assert.equal(refusal.value, value);
      assert.deepEqual(refusal.feasible, { kind: "range", minimum, maximum, unit: "s" });
    }
  });
});
