import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { admitHumanTraceKeySeconds } from "./admitHumanTraceKeySeconds";

describe("admitHumanTraceKeySeconds", () => {
  test("pins the last key on the authored closing second", () => {
    // A rounding drift of the last key is replaced by the authored end exactly.
    assert.deepEqual(requireMotionValue(admitHumanTraceKeySeconds([1, 1.5, 2.9999999999], 3)), [1, 1.5, 3]);
  });

  test("refuses an open end and a key that does not follow its predecessor", () => {
    assert.equal(readMotionFinding(admitHumanTraceKeySeconds([0, 1, 2], Infinity)).axis, "end");
    assert.equal(readMotionFinding(admitHumanTraceKeySeconds([0, 1, 1, 2], 2)).axis, "end");
    // The closing key lands on the previous one.
    assert.equal(readMotionFinding(admitHumanTraceKeySeconds([0, 1, 2], 1)).axis, "end");
  });
});
