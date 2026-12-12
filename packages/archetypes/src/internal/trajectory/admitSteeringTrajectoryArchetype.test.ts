import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import { admitSteeringTrajectoryArchetype } from "./admitSteeringTrajectoryArchetype";

// A 10 m straight into a 90 degree turn of radius 8 m and out, at 4 m/s.
const TRAJECTORY: IAutoMovieMotionTrajectory.ITrajectory = {
  start: { x: 0, z: 0, heading: 0 },
  legs: [
    { kind: "straight", length: 10 },
    { kind: "turn", radius: 8, angle: 90 },
    { kind: "straight", length: 10 },
  ],
  cruise: 4,
  startSpeed: 4,
  endSpeed: 4,
};

test("refuses a curvature step at the leg that starts it", (): void => {
  assertArchetypeRefused(
    admitSteeringTrajectoryArchetype("car", plan(), 1, "is too fast"),
    {
      domain: "archetype",
      archetype: "car",
      axis: "trajectory.legs[1]",
      feasible: null,
    },
  );
});

test("admits an easement whose curvature turns within the bound", (): void => {
  // Each 4 m easement turns 1/8 1/m in 1 s at 4 m/s: 0.125 1/(m s) <= 0.2.
  assert.equal(admitSteeringTrajectoryArchetype("car", plan(4), 0.2, "is too fast").success, true);
});

test("refuses a fast easement with the transition that halves its rate", (): void => {
  // The curvature change is fixed, so halving 0.125 to 1/16 doubles 4 m to 8 m.
  const result = admitSteeringTrajectoryArchetype("car", plan(4), 1 / 16, "is too fast");
  assert.equal(result.success, false);
  for (const error of result.errors) {
    assert.ok(error.feasible?.kind === "range");
    assert.equal(error.axis, "trajectory.transition");
    const { minimum, maximum } = error.feasible;
    assert.ok(minimum !== null && Math.abs(minimum - 8) <= 1e-12, `${minimum}`);
    assert.equal(maximum, null);
  }
});

function plan(transition?: number): IAutoMovieMotionTrajectory.IPlan {
  const result: IAutoMovieMotionTrajectory.IResult =
    AutoMovieEngineMotionTrajectoryPlanner.plan(
      transition === undefined ? TRAJECTORY : { ...TRAJECTORY, transition },
    );
  if (!result.success) throw new Error(result.errors[0]!.reason);
  return result.value;
}
