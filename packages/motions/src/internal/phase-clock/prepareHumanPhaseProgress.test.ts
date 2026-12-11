import assert from "node:assert/strict";
import { test } from "vitest";

import { prepareHumanPhaseProgress } from "./prepareHumanPhaseProgress";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

test("eases from 0 at the span's start to 1 at its end by minimum jerk", (): void => {
  const progress: (value: number) => number = requireMotionValue(prepareHumanPhaseProgress({ from: 2, to: 10 }));
  // At a quarter of the span, 10u^3 - 15u^4 + 6u^5 with u = 1/4.
  assert.equal(progress(4), 0.103515625);
  assert.equal(progress(6), 0.5);
  assert.equal(progress(2), 0);
  assert.equal(progress(10), 1);
});

test("holds 0 before the span and 1 beyond it", (): void => {
  const progress: (value: number) => number = requireMotionValue(prepareHumanPhaseProgress({ from: 2, to: 10 }));
  assert.equal(progress(-5), 0);
  assert.equal(progress(30), 1);
});

test("runs a reversed span from its start downward", (): void => {
  const progress: (value: number) => number = requireMotionValue(prepareHumanPhaseProgress({ from: 10, to: 2 }));
  assert.equal(progress(8), 0.103515625);
  assert.equal(progress(11), 0);
  assert.equal(progress(1), 1);
});

test("reads the share itself when linear", (): void => {
  const progress: (value: number) => number = requireMotionValue(prepareHumanPhaseProgress({
    from: 0,
    to: 4,
    shape: "linear",
  }));
  assert.equal(progress(1), 0.25);
  assert.equal(progress(5), 1);
});

test("refuses a span whose ends are equal on `to`", (): void => {
  const result: ReturnType<typeof prepareHumanPhaseProgress> = prepareHumanPhaseProgress({ from: 3, to: 3 });
  assert.equal(result.value, null);
  assert.partialDeepStrictEqual(readMotionFinding(result), { kind: "parameter", axis: "to", value: 3 });
});
