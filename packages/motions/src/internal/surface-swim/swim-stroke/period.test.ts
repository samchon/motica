import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

import { KEY_SECONDS } from "./KEY_SECONDS";
import { period } from "./period";

describe("period", () => {
  test("adds a keyed stroke's key intervals at the reference tempo and scales them with the tempo", () => {
    for (const stroke of ["breaststroke", "backstroke", "float"] as const) {
      let sum: number = 0;
      for (const seconds of KEY_SECONDS[stroke]) sum += seconds;
      assert.ok(nclose(requireMotionValue(period(stroke, 1)), sum, 1e-12), stroke);
      assert.ok(nclose(requireMotionValue(period(stroke, 1.5)), 1.5 * sum, 1e-12), stroke);
    }
  });

  test("keeps the butterfly at its one measured cadence and refuses any other tempo", () => {
    assert.ok(requireMotionValue(period("butterfly", 1)) > 0);
    for (const tempo of [0.9, 1.1]) {
      assert.equal(readMotionFinding(period("butterfly", tempo)).axis, "tempo");
    }
  });
});
