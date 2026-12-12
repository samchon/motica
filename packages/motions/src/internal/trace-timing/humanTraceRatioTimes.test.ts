import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanTraceRatioTimes } from "./humanTraceRatioTimes";

describe("humanTraceRatioTimes", () => {
  test("places each ratio of the window on the action clock", () => {
    // Window [2, 6]: 0 → 2, 0.25 → 3, 0.5 → 4, 1 → 6.
    assert.deepEqual(requireMotionValue(humanTraceRatioTimes([0, 0.25, 0.5, 1], 4, 2, 6, "trace")), [2, 3, 4, 6]);
  });

  test("refuses ratios that miss a point, an end or their order", () => {
    for (const ratios of [
      [0, 1],
      [0.1, 0.5, 1],
      [0, 0.5, 0.9],
      [0, 0.5, 0.5],
      [0, 0.6, 0.4, 1],
    ])
      assert.equal(readMotionFinding(humanTraceRatioTimes(ratios, ratios.length === 2 ? 3 : ratios.length, 0, 1, "trace")).axis, "ratios", ratios.join(", "));
  });

  test("refuses an open window through the key-second admission", () => {
    assert.equal(readMotionFinding(humanTraceRatioTimes([0, 1], 2, 0, Infinity, "trace")).axis, "end");
  });
});
