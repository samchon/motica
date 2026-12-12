import assert from "node:assert/strict";
import { test } from "vitest";

import { motionClockRepeat } from "./motionClockRepeat";
import type { IAutoMovieMotionClockPhase } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const SPAN: readonly IAutoMovieMotionClockPhase[] = [
  { name: "open", duration: 0.25 },
  { name: "marker", duration: 0 },
  { name: "close", duration: 0.5 },
];

test("numbers each repetition's phases from 1, keeping a zero-length marker in each", (): void => {
  assert.deepEqual(requireMotionValue(motionClockRepeat(SPAN, 2)), [
    { name: "open1", duration: 0.25 },
    { name: "marker1", duration: 0 },
    { name: "close1", duration: 0.5 },
    { name: "open2", duration: 0.25 },
    { name: "marker2", duration: 0 },
    { name: "close2", duration: 0.5 },
  ]);
  assert.deepEqual(requireMotionValue(motionClockRepeat([], 3)), []);
});

test("refuses a count that is not a positive whole number on the count axis", (): void => {
  for (const count of [0, -1, 1.5]) {
    const result: ReturnType<typeof motionClockRepeat> = motionClockRepeat(SPAN, count);
    assert.equal(result.value, null);
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    assert.equal(finding.axis, "count");
    assert.equal(finding.value, count);
  }
});
