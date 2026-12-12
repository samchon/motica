import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineGravity } from "@automovie/engine";

import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { admitLeanTrajectoryArchetype } from "./admitLeanTrajectoryArchetype";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

// A 10 m straight into a 90 degree turn of radius 8 m and out, at 4 m/s.
const TRAJECTORY: AutoMovieArchetypeTrajectory.ITrajectory = {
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
const PLAN: AutoMovieArchetypeTrajectory.IPlan = readArchetypeOperation(AutoMovieArchetypeTrajectory.plan("bicycle", TRAJECTORY));
/** The limit, in degrees, at which a turn of `radius` at `speed` leans exactly: tan = v^2 / (g r). */
const limitAt = (speed: number, radius: number): number =>
  Math.atan((speed * speed) / (AutoMovieEngineGravity.STANDARD * radius)) / AutoMovieArchetypeUnits.DEGREE;

/** Read the refused trajectory's feasible range. */
function refusal(result: ReturnType<typeof admitLeanTrajectoryArchetype>): IAutoMovieArchetypeError {
  assert.equal(result.success, false);
  const [error] = result.errors;
  assert.ok(error);
  return error;
}

test("admits a turn whose lean v^2 / (g r) stays within the limit, from the trajectory or its plan", (): void => {
  // 16 / (9.80665 * 8) = 0.204: about 11.5 degrees.
  const lean: number = limitAt(4, 8);
  assert.equal(admitLeanTrajectoryArchetype("bicycle", TRAJECTORY, lean + 1e-6).success, true);
  assert.equal(admitLeanTrajectoryArchetype("bicycle", PLAN, 45).success, true);
});

test("refuses a cruising turn by its radius, with the least radius v^2 / (g tan limit) the limit allows", (): void => {
  const limit: number = limitAt(4, 16);
  const error: IAutoMovieArchetypeError = refusal(admitLeanTrajectoryArchetype("bicycle", TRAJECTORY, limit));
  assert.equal(error.axis, "trajectory.legs[1].radius");
  assert.equal(error.value, 8);
  assert.ok(error.feasible?.kind === "range" && error.feasible.maximum === null && error.feasible.minimum !== null);
  assert.ok(Math.abs(error.feasible.minimum - 16) <= 1e-12, `${error.feasible.minimum}`);
  assert.equal(error.fix, "widen the turn or lower the cruising speed");
});

test("refuses a sampled bend by its speed, with the most speed sqrt(g r tan limit) it allows", (): void => {
  // A bend of radius 5 m at 7 m/s at sample 3, 1.5 s in.
  const bend = { radiusField: "samples[3]", speedField: "samples[3]", radius: 5, speed: 7, time: 1.5 };
  const limit: number = limitAt(3.5, 5);
  const error: IAutoMovieArchetypeError = refusal(admitLeanTrajectoryArchetype("bicycle", { ...PLAN, bends: [bend] }, limit));
  assert.equal(error.axis, "samples[3]");
  assert.equal(error.value, 7);
  assert.ok(error.feasible?.kind === "range" && error.feasible.minimum === 0);
  assert.ok(error.feasible.maximum !== null && Math.abs(error.feasible.maximum - 3.5) <= 1e-12, `${error.feasible.maximum}`);
  assert.match(error.reason, /^a 5 m bend at 7 m\/s at 1\.5 s leans the bicycle past /);
});
