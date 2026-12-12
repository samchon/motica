import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { admitRadiusTrajectoryArchetype } from "./admitRadiusTrajectoryArchetype";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

// A 10 m straight into a 90 degree turn of radius 8 m and out, at 4 m/s.
const PLAN: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("car", {
  start: { x: 0, z: 0, heading: 0 },
  legs: [
    { kind: "straight", length: 10 },
    { kind: "turn", radius: 8, angle: 90 },
    { kind: "straight", length: 10 },
  ],
  cruise: 4,
  startSpeed: 4,
  endSpeed: 4,
}));

test("admits a turn as wide as the least radius, and refuses one narrower at its leg", (): void => {
  assert.equal(admitRadiusTrajectoryArchetype("car", PLAN, 8, "passes the steering lock").success, true);
  assertArchetypeRefused(admitRadiusTrajectoryArchetype("car", PLAN, 8 + 1e-9, "passes the steering lock"), {
    domain: "archetype",
    archetype: "car",
    axis: "trajectory.legs[1].radius",
    value: 8,
    feasible: { kind: "range", minimum: 8 + 1e-9, maximum: null, unit: "m" },
    reason: "a 8 m turn passes the steering lock",
  });
});

test("names a sampled bend by its time", (): void => {
  const bend = { radiusField: "samples[2]", speedField: "samples[2]", radius: 3, speed: 2, time: 0.75 };
  assertArchetypeRefused(admitRadiusTrajectoryArchetype("car", { ...PLAN, bends: [bend] }, 4.5, "passes the steering lock"), {
    axis: "samples[2]",
    value: 3,
    reason: "a 3 m bend at 0.75 s passes the steering lock",
  });
});
