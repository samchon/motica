import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { buildMotionTrajectoryLegs } from "./buildMotionTrajectoryLegs";

const trajectory: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 10 }],
  cruise: 2,
  acceleration: 1,
  deceleration: 1,
};

function refusal(input: IAutoMovieMotionTrajectory.ITrajectory): string {
  const result = buildMotionTrajectoryLegs(input);
  assert.ok(!result.success);
  return result.errors[0]!.path;
}

describe("buildMotionTrajectoryLegs", () => {
  test("lays a straight leg on a trapezoid: 2 s up to 2 m/s, 3 s of cruise, 2 s down", () => {
    const result = buildMotionTrajectoryLegs(trajectory);
    assert.ok(result.success);
    const plan = result.value;
    assert.equal(plan.length, 10);
    assert.ok(Math.abs(plan.end - 7) < 1e-12);
    assert.ok(Math.abs(plan.at(1).distance - 0.5) < 1e-12);
    assert.ok(Math.abs(plan.at(3.5).distance - 5) < 1e-12);
    assert.ok(Math.abs(plan.at(3.5).speed - 2) < 1e-12);
    assert.ok(Math.abs(plan.when(5) - 3.5) < 1e-9);
    assert.ok(Math.abs(plan.peak - 2) < 1e-12);
  });

  test("places the walker along the start heading by the distance covered", () => {
    const result = buildMotionTrajectoryLegs(trajectory);
    assert.ok(result.success);
    const plan = result.value;
    const { x, z } = plan.at(3.5).placement.translation;
    assert.ok(Math.abs(Math.hypot(x, z) - 5) < 1e-12);
    assert.equal(plan.at(3.5).curvature, 0);
  });

  test("lays a turn by its radius and angle: r θ of length and curvature 1 / r", () => {
    const result = buildMotionTrajectoryLegs({ ...trajectory, legs: [{ kind: "turn", radius: 2, angle: 90 }] });
    assert.ok(result.success);
    const plan = result.value;
    assert.ok(Math.abs(plan.length - Math.PI) < 1e-12);
    assert.ok(Math.abs(Math.abs(plan.at(plan.when(Math.PI / 2)).curvature) - 0.5) < 1e-12);
  });

  test("refuses no legs, a cap that is not positive and a speed change without its rate", () => {
    assert.equal(refusal({ ...trajectory, legs: [] }), "$input.trajectory.legs");
    assert.equal(refusal({ ...trajectory, cruise: 0 }), "$input.trajectory.cruise");
    assert.equal(refusal({ ...trajectory, acceleration: -1 }), "$input.trajectory.acceleration");
    const { acceleration, ...withoutRate } = trajectory;
    assert.equal(refusal(withoutRate), "$input.trajectory.acceleration");
  });
});
