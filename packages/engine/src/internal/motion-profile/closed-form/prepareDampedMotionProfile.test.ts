import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProfile } from "@automovie/interface";

import { prepareDampedMotionProfile } from "./prepareDampedMotionProfile";
import { prepareMotionProfile } from "./prepareMotionProfile";

describe("prepareDampedMotionProfile", () => {
  const frequency: number = 0.75;
  const omega: number = 2 * Math.PI * frequency;
  const plan: IAutoMovieMotionProfile.IPlan = prepareDampedMotionProfile({
    type: "damped",
    from: 4,
    to: 1,
    start: 0.5,
    frequency,
  });

  test("starts at rest with the spring's pull -gap ω^2", () => {
    const state: IAutoMovieMotionProfile.IState = plan.at(0.5);
    assert.equal(state.value, 4);
    assert.ok(state.rate === 0);
    assert.ok(Math.abs(state.acceleration + 3 * omega * omega) < 1e-12);
    assert.equal(plan.end, Infinity);
  });

  test("satisfies the critically damped equation x'' + 2 ω x' + ω^2 (x - to) = 0", () => {
    for (const t of [0.6, 0.9, 1.4, 2.5]) {
      const { value, rate, acceleration }: IAutoMovieMotionProfile.IState = plan.at(t);
      assert.ok(Math.abs(acceleration + 2 * omega * rate + omega * omega * (value - 1)) < 1e-11, `t = ${t}`);
    }
  });

  test("approaches the target without overshoot", () => {
    for (const t of [0.7, 1, 2, 4, 8]) assert.ok(plan.at(t).value > 1);
    assert.ok(Math.abs(plan.at(30).value - 1) < 1e-12);
  });

  test("refuses a frequency that is not positive", () => {
    const result: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile({ type: "damped", from: 0, to: 1, start: 0, frequency: 0 });
    assert.ok(!result.success);
    assert.deepEqual([result.errors[0]!.axis, result.errors[0]!.value], ["frequency", 0]);
  });
});
