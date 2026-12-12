import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { followManoeuvreArchetype } from "./followManoeuvreArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("waits at the start and then takes the leader's own corner", (): void => {
  // The leader runs 2 m along +Z, then 2 m along +X; the follower trails 1 m.
  const leader: AutoMovieArchetypeTrajectory.IPlan = archetypeTrajectoryPlan(
    (t: number): IAutoMovieVector3 => ({ x: 2 * Math.max(0, t - 1), y: 0, z: 2 * Math.min(1, t) }),
    (t: number): number => (t < 1 ? 0 : 90),
  );
  const samples = requireArchetypeFixture(followManoeuvreArchetype(leader, 1, 0, 2, 0.5));
  at(samples[0], 0, { x: 0, y: 0, z: 0 });
  at(samples[1], 0.5, { x: 0, y: 0, z: 0 });
  at(samples[3], 1.5, { x: 0, y: 0, z: 2 });
  at(samples[4], 2, { x: 1, y: 0, z: 2 });
});

function at(sample: AutoMovieArchetypeTrajectory.ISample | undefined, time: number, point: IAutoMovieVector3): void {
  assert.ok(sample, `no sample at ${time} s`);
  assert.equal(sample.time, time);
  assert.ok(
    Math.hypot(sample.x - point.x, (sample.y ?? 0) - point.y, sample.z - point.z) <= 32 * Number.EPSILON,
    `Expected ${JSON.stringify(point)} at ${time} s, got ${JSON.stringify(sample)}`,
  );
}
