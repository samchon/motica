import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieSpeedProfile } from "@automovie/interface";

import { prepareMotionSpeedProfile } from "./prepareMotionSpeedProfile";

describe("prepareMotionSpeedProfile", () => {
  test("traverses and inverts a capped rest-to-rest trapezoid", (): void => {
    const result: ReturnType<typeof prepareMotionSpeedProfile> = prepareMotionSpeedProfile({
      start: 7,
      speed: 0,
      acceleration: 2,
      deceleration: 2,
      stretches: [{ kind: "distance", length: 9, cap: 3, speed: 0 }],
    });
    assert.ok(result.success);
    const profile: IAutoMovieSpeedProfile.IProfile = result.value;

    assert.deepEqual(
      profile.phases.map((phase) => phase.end),
      [8.5, 10, 11.5],
    );
    assert.deepEqual(profile.at(7.75), {
      distance: 0.5625,
      speed: 1.5,
      acceleration: 2,
    });
    assert.deepEqual(profile.at(9.25), {
      distance: 4.5,
      speed: 3,
      acceleration: 0,
    });
    assert.deepEqual(profile.at(10.75), {
      distance: 8.4375,
      speed: 1.5,
      acceleration: -2,
    });
    assert.equal(profile.when(0.5625), 7.75);
    assert.equal(profile.when(4.5), 9.25);
    assert.equal(profile.when(8.4375), 10.75);
  });
});
