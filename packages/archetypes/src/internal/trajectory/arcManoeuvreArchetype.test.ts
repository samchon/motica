import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeManoeuvre } from "../../core/AutoMovieArchetypeManoeuvre";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { arcManoeuvreArchetype } from "./arcManoeuvreArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const ROUNDING: number = 32 * Number.EPSILON;
const RANGE: AutoMovieArchetypeManoeuvre.ISpeedRange = { minimum: 1, maximum: 6 };
const ARC: AutoMovieArchetypeManoeuvre.IArc = {
  centre: { x: 0, y: 0, z: 0 },
  radius: 2,
  bearing: 0,
  sweep: 180,
  start: 1,
  end: 3,
};

test("visits the three cardinal points of a half turn", (): void => {
  const samples: AutoMovieArchetypeTrajectory.ISample[] = requireArchetypeFixture(arcManoeuvreArchetype("arc", ARC, RANGE, 1));
  assert.equal(samples.length, 3);
  at(samples[0], 1, { x: 0, y: 0, z: 2 });
  at(samples[1], 2, { x: 2, y: 0, z: 0 });
  at(samples[2], 3, { x: 0, y: 0, z: -2 });
});

test("refuses a radius outside the gait's speed range with both bounds", (): void => {
  // A half turn in 2 s runs pi r / 2 m/s, so 1 to 6 m/s admits 2/pi to 12/pi m.
  const result = arcManoeuvreArchetype("arc", { ...ARC, radius: 0.5 }, RANGE, 1);
  assert.equal(result.success, false);
  const [error] = result.errors;
  assert.ok(error?.feasible?.kind === "range");
  assert.equal(error.axis, "radius");
  const { minimum, maximum } = error.feasible;
  assert.ok(minimum !== null && maximum !== null);
  assert.ok(Math.abs(minimum - 2 / Math.PI) <= ROUNDING);
  assert.ok(Math.abs(maximum - 12 / Math.PI) <= ROUNDING);
});

function at(sample: AutoMovieArchetypeTrajectory.ISample | undefined, time: number, point: IAutoMovieVector3): void {
  assert.ok(sample, `no sample at ${time} s`);
  assert.equal(sample.time, time);
  assert.ok(
    Math.hypot(sample.x - point.x, (sample.y ?? 0) - point.y, sample.z - point.z) <= ROUNDING,
    `Expected ${JSON.stringify(point)} at ${time} s, got ${JSON.stringify(sample)}`,
  );
}
