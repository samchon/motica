import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProfile } from "@automovie/interface";

import { prepareMinimumJerkMotionProfile } from "./prepareMinimumJerkMotionProfile";
import { prepareMotionProfile } from "./prepareMotionProfile";

describe("prepareMinimumJerkMotionProfile", () => {
  const plan: IAutoMovieMotionProfile.IPlan = prepareMinimumJerkMotionProfile({
    type: "minimum-jerk",
    from: 2,
    to: 6,
    start: 1,
    end: 3,
  });

  test("passes the mean at mid-window with the quintic's peak rate 15 D / 8 T and no acceleration", () => {
    const mid: IAutoMovieMotionProfile.IState = plan.at(2);
    assert.ok(Math.abs(mid.value - 4) < 1e-12);
    assert.ok(Math.abs(mid.rate - (15 * 4) / (8 * 2)) < 1e-12);
    assert.ok(Math.abs(mid.acceleration) < 1e-12);
  });

  test("reads s(1/4) = 10/64 - 15/256 + 6/1024 of the travel a quarter in (Flash and Hogan 1985)", () => {
    assert.ok(Math.abs(plan.at(1.5).value - (2 + 4 * (10 / 64 - 15 / 256 + 6 / 1024))) < 1e-12);
  });

  test("holds the rests outside the window", () => {
    assert.deepEqual(plan.at(0), { value: 2, rate: 0, acceleration: 0 });
    assert.deepEqual(plan.at(3), { value: 6, rate: 0, acceleration: 0 });
  });

  test("refuses a window that does not end after it starts", () => {
    const result: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile({ type: "minimum-jerk", from: 0, to: 1, start: 2, end: 2 });
    assert.ok(!result.success);
    assert.deepEqual([result.errors[0]!.cause, result.errors[0]!.axis, result.errors[0]!.value], ["window", "end", 2]);
  });
});
