import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory, IAutoMovieSpeedProfile } from "@automovie/interface";

import { AutoMovieEngineMotionTrajectoryPlanner } from "../../../motion/AutoMovieEngineMotionTrajectoryPlanner";
import type { IMotionTrajectoryPathLeg } from "../geometry/IMotionTrajectoryPathLeg";
import { prepareJerkedMotionTrajectory } from "./prepareJerkedMotionTrajectory";

// A rest-to-rest triangle whose acceleration steps 0 → 2 → −2 → 0 m/s².
const TRIANGLE: IAutoMovieSpeedProfile.IProfile = {
  phases: [
    { start: 0, end: 1, from: 0, to: 1, speed: 0, acceleration: 2, anchor: "start", stretch: 0 },
    { start: 1, end: 2, from: 1, to: 2, speed: 2, acceleration: -2, anchor: "start", stretch: 0 },
  ],
  stretches: [],
  start: 0,
  end: 2,
  length: 2,
  peak: 2,
  at: (t: number) =>
    t <= 0
      ? { distance: 0, speed: 0, acceleration: 0 }
      : t <= 1
        ? { distance: t * t, speed: 2 * t, acceleration: 2 }
        : t < 2
          ? { distance: 1 + 2 * (t - 1) - (t - 1) * (t - 1), speed: 4 - 2 * t, acceleration: -2 }
          : { distance: 2, speed: 0, acceleration: 0 },
  when: (distance: number): number => (distance <= 1 ? Math.sqrt(distance) : 2 - Math.sqrt(2 - distance)),
};

function trajectory(fields: Partial<IAutoMovieMotionTrajectory.ITrajectory>): IAutoMovieMotionTrajectory.ITrajectory {
  return {
    jerk: 8,
    start: { x: 0, z: 0, heading: 0 },
    legs: [{ kind: "straight", length: 2 }, { kind: "straight", length: 2 }],
    cruise: 2,
    acceleration: 2,
    deceleration: 2,
    ...fields,
  };
}

function leg(pause?: number): IMotionTrajectoryPathLeg {
  return { leg: pause === undefined ? {} : { pause } } as IMotionTrajectoryPathLeg;
}

function refusal(fields: Partial<IAutoMovieMotionTrajectory.ITrajectory>): IAutoMovieMotionTrajectory.IError {
  const result = AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory(fields));
  assert.ok(!result.success);
  return result.errors[0]!;
}

describe("prepareJerkedMotionTrajectory", () => {
  test("smooths over the largest acceleration step divided by the jerk cap", () => {
    // The 4 m/s² step from +2 to −2 at an 8 m/s³ cap ramps for 0.5 s.
    const smoothed = prepareJerkedMotionTrajectory(8, TRIANGLE, [leg(), leg(0.5)]);
    assert.ok(smoothed.success);
    assert.equal(smoothed.value.window, 0.5);
    assert.equal(smoothed.value.end, 2.5);
  });

  test("admits marks that end at rest", () => {
    const result = AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory({ speeds: [2, 0] }));
    assert.ok(result.success);
    assert.equal(result.value.at(result.value.end).speed, 0);
  });

  test("refuses a nonpositive cap, a moving start or end and a pause shorter than the ramp", () => {
    assert.equal(refusal({ jerk: 0 }).path, "$input.trajectory.jerk");
    const start = refusal({ startSpeed: 1 });
    assert.equal(start.path, "$input.trajectory.startSpeed");
    assert.deepEqual(start.feasible, { kind: "range", minimum: 0, maximum: 0, unit: "m/s" });
    assert.equal(refusal({ endSpeed: 1 }).path, "$input.trajectory.endSpeed");
    assert.equal(refusal({ speeds: [2, 1] }).path, "$input.trajectory.speeds[1]");
    const result = prepareJerkedMotionTrajectory(8, TRIANGLE, [leg(), leg(0.25)]);
    assert.ok(!result.success);
    const pause = result.errors[0]!;
    assert.equal(pause.path, "$input.trajectory.legs[1].pause");
    assert.equal(pause.reason, "a 0.25 s pause is shorter than the jerk cap's 0.5 s ramp");
    assert.deepEqual(pause.feasible, { kind: "range", minimum: 0.5, maximum: null, unit: "s" });
  });
});
