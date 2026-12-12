import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProfile } from "@automovie/interface";

import { prepareRestMotionProfile } from "./prepareRestMotionProfile";
import { prepareMotionProfile } from "./prepareMotionProfile";

describe("prepareRestMotionProfile", () => {
  test("ends a trapezoid after two phases and its cruise, offset by the start", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareRestMotionProfile({
      type: "trapezoid",
      from: 0,
      to: 10,
      start: 1,
      rate: 2,
      acceleration: 1,
    });
    assert.equal(plan.end, 8);
    assert.deepEqual(plan.at(0.5), { value: 0, rate: 0, acceleration: 0 });
    assert.deepEqual(plan.at(2), { value: 0.5, rate: 1, acceleration: 1 });
    assert.deepEqual(plan.at(8), { value: 10, rate: 0, acceleration: 0 });
  });

  test("ends a jerk-limited move at 2 Ta + cruise", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareRestMotionProfile({
      type: "jerk-limited",
      from: 0,
      to: -10,
      start: 0,
      rate: 2,
      acceleration: 1,
      jerk: 1,
    });
    assert.equal(plan.end, 8);
    assert.ok(Math.abs(plan.at(4).value + 5) < 1e-12);
    assert.equal(plan.at(4).rate, -2);
  });

  test("ends at its start without moving for a zero distance", () => {
    const plan: IAutoMovieMotionProfile.IPlan = prepareRestMotionProfile({
      type: "trapezoid",
      from: 3,
      to: 3,
      start: 2,
      rate: 1,
      acceleration: 1,
    });
    assert.equal(plan.end, 2);
    assert.deepEqual(plan.at(5), { value: 3, rate: 0, acceleration: 0 });
  });

  test("refuses a cap that is not positive", () => {
    const rate: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile({ type: "trapezoid", from: 0, to: 1, start: 0, rate: 0, acceleration: 1 });
    assert.ok(!rate.success);
    assert.deepEqual([rate.errors[0]!.axis, rate.errors[0]!.value], ["rate", 0]);
    const jerk: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile({
          type: "jerk-limited",
          from: 0,
          to: 1,
          start: 0,
          rate: 1,
          acceleration: 1,
          jerk: -2,
        });
    assert.ok(!jerk.success);
    assert.deepEqual([jerk.errors[0]!.axis, jerk.errors[0]!.value], ["jerk", -2]);
  });
});
