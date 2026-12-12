import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { buildMotionTrajectoryLegs } from "./timing/buildMotionTrajectoryLegs";
import { prepareRouteSample } from "./prepareRouteSample";

const trajectory: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [{ kind: "straight", length: 4 }, { kind: "turn", radius: 2, angle: 90 }, { kind: "straight", length: 3 }],
  cruise: 2,
  acceleration: 1,
  deceleration: 1,
};
const result = buildMotionTrajectoryLegs(trajectory);
assert.ok(result.success);
const plan = result.value;
const placed = (distance: number) => plan.at(plan.when(distance)).placement.translation;

describe("prepareRouteSample", () => {
  const at = prepareRouteSample(plan);

  test("reads the plan's placement at the time it reaches a distance", () => {
    for (const distance of [1, 4 + Math.PI / 2, plan.length - 1]) {
      const point = at(distance).point;
      const expected = placed(distance);
      assert.ok(Math.abs(point.x - expected.x) + Math.abs(point.z - expected.z) < 1e-12);
    }
  });

  test("reads a unit tangent and the bend toward the inside of the turn", () => {
    const sample = at(4 + Math.PI / 2);
    assert.ok(Math.abs(Math.hypot(sample.tangent.x, sample.tangent.y, sample.tangent.z) - 1) < 1e-12);
    assert.ok(Math.abs(Math.hypot(sample.curvature.x, sample.curvature.y, sample.curvature.z) - 0.5) < 1e-9);
    assert.ok(Math.abs(sample.curvature.x * sample.tangent.x + sample.curvature.z * sample.tangent.z) < 1e-12);
  });

  test("runs on along the end tangents beyond the route", () => {
    const end = at(plan.length);
    const past = at(plan.length + 2);
    assert.ok(Math.abs(past.point.x - (end.point.x + 2 * end.tangent.x)) + Math.abs(past.point.z - (end.point.z + 2 * end.tangent.z)) < 1e-12);
  });

  test("turns a reversed leg's tangent against the facing", () => {
    const result = buildMotionTrajectoryLegs({ ...trajectory, legs: [{ kind: "straight", length: 4, reverse: true }] });
    assert.ok(result.success);
    const reversed = result.value;
    const sample = prepareRouteSample(reversed)(2);
    const before = reversed.at(reversed.when(1)).placement.translation;
    const after = reversed.at(reversed.when(3)).placement.translation;
    const way = { x: after.x - before.x, z: after.z - before.z };
    assert.ok(sample.tangent.x * way.x + sample.tangent.z * way.z > 0);
  });
});
