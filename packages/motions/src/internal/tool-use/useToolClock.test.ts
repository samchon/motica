import type { IAutoMovieMotionClock, IAutoMovieMotionEvent } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { TOOL_PERIODS } from "./TOOL_PERIODS";
import { TOOL_STROKE_SPEED } from "./TOOL_STROKE_SPEED";
import { useToolClock } from "./useToolClock";

describe("useToolClock", () => {
  test("lays out reaching, cycle half-periods (ready/cycleK and contactK), and recover", () => {
    const clock: IAutoMovieMotionClock = requireMotionValue(useToolClock({
      kind: "hammer",
      work: { on: { x: 0, y: 0.8, z: 0.4 }, radius: 0 },
      travel: 0.3,
      cycles: 2,
      modifiers: { tempo: 1, hold: 1, extent: 1, curvature: 1, bend: 1, step: 1, swing: 1 },
    }));
    const period: number = TOOL_PERIODS.hammer;
    const expectedEnd: number = 0.3 + 2 * period + 0.3;
    assert.ok(Math.abs(clock.end - expectedEnd) < 1e-12);
    assert.deepEqual(
      clock.events().map(({ name }: IAutoMovieMotionEvent): string => name),
      ["reaching", "ready", "contact1", "cycle2", "contact2", "recover"],
    );
    const contact1: IAutoMovieMotionEvent = clock.events().find(({ name }: IAutoMovieMotionEvent): boolean => name === "contact1")!;
    assert.ok(Math.abs(contact1.time - (0.3 + period / 2)) < 1e-12);
  });

  test("computes a stir cycle period from its circle circumference divided by stroke speed", () => {
    const radius: number = 0.1;
    const clock: IAutoMovieMotionClock = requireMotionValue(useToolClock({
      kind: "stir",
      work: { on: { x: 0, y: 0.8, z: 0.4 }, radius },
      travel: 0.25,
      cycles: 1,
      modifiers: { tempo: 1, hold: 1, extent: 1, curvature: 1, bend: 1, step: 1, swing: 1 },
    }));
    const period: number = (2 * Math.PI * radius) / TOOL_STROKE_SPEED;
    assert.ok(Math.abs(clock.end - (0.5 + period)) < 1e-12);
  });
});
