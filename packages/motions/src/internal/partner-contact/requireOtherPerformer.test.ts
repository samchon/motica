import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../test/motions/readMotionFinding";

import { requireOtherPerformer } from "./requireOtherPerformer";

describe("requireOtherPerformer", () => {
  test("admits a distinct partner and refuses the performer itself on the partner axis", () => {
    assert.deepEqual(requireOtherPerformer("a", "b", "a high five needs two hands"), { success: true, value: null });
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      requireOtherPerformer("a", "a", "a high five needs two hands"),
    );
    assert.deepEqual([refusal.kind, refusal.axis, refusal.value, refusal.reason], [
      "parameter", "partner", "a", "a high five needs two hands",
    ]);
  });
});
