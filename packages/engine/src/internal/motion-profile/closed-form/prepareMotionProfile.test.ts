import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionProfile, IAutoMovieMotionProfilePendulum } from "@automovie/interface";

import { prepareMotionProfile } from "./prepareMotionProfile";

function planFor(profile: IAutoMovieMotionProfile): IAutoMovieMotionProfile.IPlan {
  const result: ReturnType<typeof prepareMotionProfile> = prepareMotionProfile(profile);
  assert.ok(result.success);
  return result.value;
}

describe("prepareMotionProfile", () => {
  test("captures the parameters so a later change to the input leaves the plan alone", () => {
    const profile: IAutoMovieMotionProfile = { type: "braked", from: 0, to: 4, start: 0, rate: 2 };
    const plan: IAutoMovieMotionProfile.IPlan = planFor(profile);
    profile.to = 40;
    assert.equal(plan.end, 4);
    assert.deepEqual(plan.profile, { type: "braked", from: 0, to: 4, start: 0, rate: 2 });
    assert.equal(plan.at(4).value, 4);
  });

  test("copies a pendulum's body, not only the profile", () => {
    const profile: IAutoMovieMotionProfilePendulum = {
      type: "pendulum",
      release: 30,
      start: 0,
      pendulum: { mass: 1, arm: 1, moment: 1, rest: 0 },
    };
    const plan: IAutoMovieMotionProfile.IPlan = planFor(profile);
    profile.pendulum.rest = 90;
    assert.equal((plan.profile as IAutoMovieMotionProfilePendulum).pendulum.rest, 0);
  });

  test("dispatches each kind to its own closed form", () => {
    assert.equal(planFor({ type: "minimum-jerk", from: 0, to: 1, start: 0, end: 2 }).end, 2);
    assert.equal(
      planFor({ type: "trapezoid", from: 0, to: 10, start: 0, rate: 2, acceleration: 1 }).end,
      7,
    );
    assert.equal(
      planFor({ type: "jerk-limited", from: 0, to: 10, start: 0, rate: 2, acceleration: 1, jerk: 1 })
        .end,
      8,
    );
    assert.equal(planFor({ type: "damped", from: 0, to: 1, start: 0, frequency: 1 }).end, Infinity);
  });
});
