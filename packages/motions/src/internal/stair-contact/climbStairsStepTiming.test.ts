import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { WALK_ROOT_REFERENCE_HIP } from "../locomotion/WALK_ROOT_REFERENCE_HIP";
import { climbStairsStepTiming } from "./climbStairsStepTiming";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IStairTiming } from "./IStairTiming";

describe("climbStairsStepTiming", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // 90 steps/min = 2/3 s per step at reference hip height, scaled by sqrt(hip / ref).
  const expectedPeriod: number =
    (60 / 90) * Math.sqrt(body.measure.hipHeight / WALK_ROOT_REFERENCE_HIP);

  test("computes count + 1 steps for stepOverStep and 2 * count for stepByStep on the similarity-scaled period", () => {
    const over: IStairTiming = requireMotionValue(climbStairsStepTiming(body, { count: 4, pattern: "stepOverStep" }));
    assert.equal(over.steps, 5);
    assert.ok(Math.abs(over.period - expectedPeriod) < 1e-12);

    const byStep: IStairTiming = requireMotionValue(climbStairsStepTiming(body, { count: 4, pattern: "stepByStep" }));
    assert.equal(byStep.steps, 8);
    assert.ok(Math.abs(byStep.period - expectedPeriod) < 1e-12);
  });

  test("refuses tread counts rounding below one on the count axis", () => {
    for (const bad of [0, -2, 0.4]) {
      const result: ReturnType<typeof climbStairsStepTiming> =
        climbStairsStepTiming(body, { count: bad, pattern: "stepOverStep" });
      assert.equal(result.success, false);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.axis, "count");
      assert.equal(result.errors[0]?.value, bad);
    }
  });
});
