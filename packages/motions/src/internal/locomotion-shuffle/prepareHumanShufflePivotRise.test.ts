import { nclose } from "@automovie/config";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";

import { prepareHumanFootOffset } from "../jump/prepareHumanFootOffset";
import { prepareHumanShufflePivotRise } from "./prepareHumanShufflePivotRise";

describe("prepareHumanShufflePivotRise", () => {
  /**
   * A pivot foot's heel rise about its ball through the steps.
   *
   * Scenarios, on the average man with a 4 cm clearance:
   *
   * 1. One step rises from flat over its first half to the top and comes down
   *    over its second half, flat at both ends.
   * 2. Three steps rise over the first half of the first step, stay at the top
   *    through every landing between, and come down over the second half of
   *    the last step.
   * 3. The top lifts the heel the clearance about the ball: the arcsine of the
   *    clearance over the heel's distance from the ball.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the rise's three spans and its top.
   * @evidence contracts/development/testing.md#behavioral-verification Reads the rise of one-step and three-step shuffles at their ends, halves and landings.
   * @evidence contracts/development/testing.md#independent-expectations The top is computed from the body's heel and ball sockets and the clearance; the ends are flat because a turn at rest needs no rise.
   */
  test("rises onto the ball as the turn starts, keeps it through the landings and comes down as it ends", async () => {
    const body = await humanFixtureBody("m-average");
    const clearance: number = 0.04;
    const reach: number = AutoMovieEngineVector3.distance(
      prepareHumanFootOffset(body, "left", "heel")(),
      prepareHumanFootOffset(body, "left", "ball")(),
    );
    const top: number = (Math.asin(clearance / reach) * 180) / Math.PI;
    assert.ok(top > 0, "a heel behind the ball has a rise");

    const one = prepareHumanShufflePivotRise(body, { count: 1, clearance }, "left");
    assert.ok(nclose(one(0, 0), 0, 1e-12), "flat as the only step starts");
    assert.ok(nclose(one(0, 0.5), top, 1e-9), "on the ball at the step's middle");
    assert.ok(nclose(one(0, 1), 0, 1e-12), "flat as the only step ends");
    assert.ok(one(0, 0.25) > 0 && one(0, 0.25) < top, "rising over the first half");

    const three = prepareHumanShufflePivotRise(body, { count: 3, clearance }, "left");
    assert.ok(nclose(three(0, 0), 0, 1e-12), "flat as the first step starts");
    assert.ok(nclose(three(0, 1), top, 1e-9), "on the ball at the first landing");
    for (const ratio of [0, 0.3, 0.7, 1])
      assert.ok(nclose(three(1, ratio), top, 1e-9), "on the ball through the middle step");
    assert.ok(nclose(three(2, 0), top, 1e-9), "on the ball as the last step starts");
    assert.ok(nclose(three(2, 1), 0, 1e-12), "flat as the last step ends");
  });
});
