import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProfile } from "@automovie/interface";

import { prepareBrakedMotionProfile } from "./prepareBrakedMotionProfile";
import { prepareMotionProfile } from "./prepareMotionProfile";

describe("prepareBrakedMotionProfile", () => {
  test("brakes from the rate to rest over T = 2 |D| / rate with constant deceleration", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareBrakedMotionProfile({
      type: "braked",
      from: 1,
      to: 7,
      start: 2,
      rate: 3,
    });
    assert.equal(plan.end, 6);
    assert.deepEqual(plan.at(2), { value: 1, rate: 3, acceleration: -0.75 });
    assert.deepEqual(plan.at(4), { value: 5.5, rate: 1.5, acceleration: -0.75 });
    assert.deepEqual(plan.at(6), { value: 7, rate: 0, acceleration: 0 });
    assert.deepEqual(plan.at(1), { value: 1, rate: 0, acceleration: 0 });
  });

  test("signs the rate and deceleration toward a smaller target", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareBrakedMotionProfile({
      type: "braked",
      from: 0,
      to: -2,
      start: 0,
      rate: 1,
    });
    assert.equal(plan.end, 4);
    assert.deepEqual(plan.at(0), { value: 0, rate: -1, acceleration: 0.25 });
  });

  test("ends at its start for zero travel and refuses a rate that is not positive", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareBrakedMotionProfile({
      type: "braked",
      from: 2,
      to: 2,
      start: 3,
      rate: 1,
    });
    assert.equal(plan.end, 3);
    assert.deepEqual(plan.at(3), { value: 2, rate: 0, acceleration: 0 });
    const result: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile({ type: "braked", from: 0, to: 1, start: 0, rate: -1 });
    assert.ok(!result.success);
    assert.deepEqual([result.errors[0]!.axis, result.errors[0]!.value], ["rate", -1]);
  });
});
