import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieCaptureFramePlanProps } from "@automovie/interface";

import { captureRefusalReason } from "../test/captureRefusalReason";
import { requireVideoValue } from "../test/requireVideoValue";
import { planCaptureFrames } from "./planCaptureFrames";

/** One second of footage containing exactly the four quarter-second frames. */
const clip: IAutoMovieCaptureFramePlanProps = {
  durationSeconds: 1, fps: 4,
  sampling: { kind: "even", from: 0, to: null, rate: 4 },
  events: [], cuts: [], window: 0,
};

void test("merges evenly requested frames with overlapping event and cut windows", () => {
  const plan = requireVideoValue(planCaptureFrames({
    ...clip, sampling: { kind: "even", from: 0, to: null, rate: 2 },
    events: [0.26], cuts: [0, 1], window: 1,
  }));
  assert.deepEqual(plan.times, [
    { seconds: 0, frame: 0 }, { seconds: 0.25, frame: 1 },
    { seconds: 0.5, frame: 2 }, { seconds: 0.75, frame: 3 },
  ]);
  assert.deepEqual(plan.windows, [
    { kind: "event", seconds: 0.26, frame: 1, first: 0, last: 2, clipped: false },
    { kind: "cut", seconds: 0, frame: 0, first: 0, last: 1, clipped: true },
    { kind: "cut", seconds: 1, frame: 3, first: 2, last: 3, clipped: true },
  ]);
});

void test("keeps explicit off-grid and final seconds while pinning events to encoded frames", () => {
  assert.deepEqual(requireVideoValue(planCaptureFrames(clip)).times.map(({ frame }) => frame), [0, 1, 2, 3]);
  assert.deepEqual(requireVideoValue(planCaptureFrames({ ...clip, durationSeconds: 0.6 })).times.map(({ frame }) => frame), [0, 1]);
  const plan = requireVideoValue(planCaptureFrames({
    ...clip, sampling: { kind: "at", seconds: [1, 0.51, 0.25] }, events: [0.999, 1],
  }));
  assert.deepEqual(plan.times, [
    { seconds: 0.25, frame: 1 }, { seconds: 0.51, frame: null },
    { seconds: 0.75, frame: 3 }, { seconds: 1, frame: null },
  ]);
  assert.deepEqual(plan.windows, [
    { kind: "event", seconds: 0.999, frame: 3, first: 3, last: 3, clipped: true },
    { kind: "event", seconds: 1, frame: 3, first: 3, last: 3, clipped: true },
  ]);
});

void test("rejects unusable clocks and intervals before exposing a capture plan", () => {
  assert.match(captureRefusalReason(planCaptureFrames({ ...clip, fps: 0 })), /frame rate 0 is not positive/u);
  assert.match(captureRefusalReason(planCaptureFrames({
    ...clip, sampling: { kind: "even", from: -0.25, to: null, rate: 4 },
  })), /does not lie within/u);
  assert.match(captureRefusalReason(planCaptureFrames({
    ...clip, sampling: { kind: "even", from: 0.75, to: 0.5, rate: 4 },
  })), /does not lie within/u);
  assert.match(captureRefusalReason(planCaptureFrames({
    ...clip, sampling: { kind: "even", from: 0, to: null, rate: 0 },
  })), /sampling rate must be positive/u);
  assert.match(captureRefusalReason(planCaptureFrames({ ...clip, cuts: [1.25] })), /cut at 1.25 s lies outside/u);
});
