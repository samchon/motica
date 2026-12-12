import { AutoMovieEngineMotionCycle } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionCycle,
  IAutoMovieMotionPhasesCycleSpan,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareCycleSpanSeconds } from "./prepareCycleSpanSeconds";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

function span(start: number, end: number): IAutoMovieMotionPhasesCycleSpan {
  return { type: "cycle", entity: "wheel", cycle: "turn", start, end };
}

/** A cycle turning from 0 s at a constant period, in seconds. */
const steady = (seconds: number): IAutoMovieMotionCycle => {
  const result = AutoMovieEngineMotionCycle.prepareFromTime({ name: "turn", start: 0, frequency: 1 / seconds });
  assert.ok(result.success);
  return result.value;
};

test("waits for the span's opening share at or after the second, then for its closing share", () => {
  // A one-second cycle at share 0.25: share 0 comes again at 1 s, share 0.5
  // at 1.5 s, 1.25 s on.
  assert.equal(requireMotionValue(prepareCycleSpanSeconds("a", span(0, 0.5), steady(1))(0.25)), 1.25);
  // At the opening share itself, the span opens at once.
  assert.equal(requireMotionValue(prepareCycleSpanSeconds("a", span(0, 0.5), steady(1))(0)), 0.5);
  // Share 0.5 is still ahead at 0.25 s, so it opens this turn and closes at 0.75.
  assert.equal(requireMotionValue(prepareCycleSpanSeconds("a", span(0.5, 0.75), steady(1))(0.25)), 0.5);
});

test("measures the shares in the cycle's own period", () => {
  assert.equal(requireMotionValue(prepareCycleSpanSeconds("a", span(0, 0.5), steady(2))(0)), 1);
});

test("inverts a cycle of changing period", () => {
  // Turns t^2, so one turn at 1 s and one and a half at sqrt(1.5) s.
  const accelerating: IAutoMovieMotionCycle = AutoMovieEngineMotionCycle.prepareFromTurns({
    name: "turn",
    turns: (t: number): number => t * t,
    period: (t: number): number => 1 / (2 * t),
    when: (turns: number): number => Math.sqrt(turns),
  });
  const seconds: number = requireMotionValue(prepareCycleSpanSeconds("a", span(0, 0.5), accelerating)(1));
  assert.ok(Math.abs(seconds - (Math.sqrt(1.5) - 1)) <= 1e-12);
});

test("refuses a cycle that stops before the span closes", () => {
  // The cycle stops a quarter turn in, at 0.25 s.
  const result = AutoMovieEngineMotionCycle.prepareFromTime({
    name: "turn",
    start: 0,
    end: 0.25,
    frequency: 1,
  });
  assert.ok(result.success);
  const stopped = result.value;
  {
    const finding: IAutoMovieMotionError = readMotionFinding(prepareCycleSpanSeconds("phases[2].length", span(0, 0.5), stopped)(0));
    assert.ok(finding.kind === "participant" &&
      finding.axis === "phases[2].length");
  }
});
