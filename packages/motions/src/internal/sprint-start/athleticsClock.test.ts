import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionManner,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { athleticsClock } from "./athleticsClock";

const NEUTRAL: IAutoMovieMotionManner.IModifiers = {
  tempo: 1,
  hold: 1,
  extent: 1,
  curvature: 0,
  bend: 0,
  step: 1,
  swing: 1,
};

test("times the crouch and drive by tempo, the set by hold, and the reaction by its own seconds", () => {
  const clock: IAutoMovieMotionClock = requireMotionValue(athleticsClock(1.5, 0.8, 0.6, 0.15, {
    ...NEUTRAL,
    tempo: 0.8,
    hold: 1.5,
  }));
  for (const [name, seconds] of [
    ["onYourMarks", 0],
    ["set", 1.2],
    ["gun", 2.4],
    ["release", 2.55],
    ["rearBlockOff", 2.79],
    ["blockExit", 3.03],
  ] as const)
    assert.ok(Math.abs(clock.time(name) - seconds) < 1e-12, name);
});

test("leaves the block exits absent in a held set without a drive", () => {
  const clock: IAutoMovieMotionClock = requireMotionValue(athleticsClock(1.5, 0.8, undefined, 0.2, NEUTRAL));
  assert.equal(clock.time("set"), 1.5);
  assert.ok(Math.abs(clock.time("gun") - 2.3) < 1e-12);
  assert.ok(Math.abs(clock.end - 2.301) < 1e-12);
  const instants: readonly string[] = clock.instants.map(({ name }) => name);
  assert.ok(!instants.includes("release"));
  assert.ok(!instants.includes("rearBlockOff"));
  assert.ok(!instants.includes("blockExit"));
});

test("returns a negative set duration without publishing block events", (): void => {
  const result: ReturnType<typeof athleticsClock> = athleticsClock(1, -0.2, 0.6, 0.15, NEUTRAL, 4);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.axis, "hold");
  assert.equal(result.errors[0]?.value, -0.2);
  assert.equal(result.errors[0]?.location?.filmTime, 4);
});
