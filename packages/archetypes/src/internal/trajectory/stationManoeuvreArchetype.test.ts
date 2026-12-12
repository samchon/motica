import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { stationManoeuvreArchetype } from "./stationManoeuvreArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("turns a station's offset with its translating carrier", (): void => {
  // The carrier runs 2 m along +Z, then turns to 90 degrees and runs 2 m along +X.
  const carrier: AutoMovieArchetypeTrajectory.IPlan = archetypeTrajectoryPlan(
    (t: number): IAutoMovieVector3 => ({ x: 2 * Math.max(0, t - 1), y: 0, z: 2 * Math.min(1, t) }),
    (t: number): number => (t < 1 ? 0 : 90),
  );
  const samples = requireArchetypeFixture(stationManoeuvreArchetype(carrier, { x: 1, y: 0, z: 0 }, 0, 2, 1));
  at(samples[0], 0, { x: 1, y: 0, z: 0 });
  at(samples[2], 2, { x: 2, y: 0, z: 1 });
});

function at(sample: AutoMovieArchetypeTrajectory.ISample | undefined, time: number, point: IAutoMovieVector3): void {
  assert.ok(sample, `no sample at ${time} s`);
  assert.equal(sample.time, time);
  assert.ok(
    Math.hypot(sample.x - point.x, (sample.y ?? 0) - point.y, sample.z - point.z) <= 32 * Number.EPSILON,
    `Expected ${JSON.stringify(point)} at ${time} s, got ${JSON.stringify(sample)}`,
  );
}
