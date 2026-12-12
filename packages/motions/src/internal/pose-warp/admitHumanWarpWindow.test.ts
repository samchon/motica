import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionError } from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitHumanWarpWindow } from "./admitHumanWarpWindow";

test("admits a landing after the window opens", () => {
  assert.equal(requireMotionValue(admitHumanWarpWindow(1.25, 1)), 1.25);
  assert.equal(requireMotionValue(admitHumanWarpWindow(Number.MIN_VALUE, 0)), Number.MIN_VALUE);
});

test("refuses a landing at or before the opening on the time axis", () => {
  for (const time of [1, 0.5]) {
    const finding: IAutoMovieMotionError = readMotionFinding(admitHumanWarpWindow(time, 1));
    assert.equal(finding.kind, "parameter");
    assert.equal(finding.axis, "time");
    assert.equal(finding.value, time);
  }
});
