import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { createRampArchetype } from "./createRampArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

// An ADA 405.2 steepest ramp, 1:12, rising 0.6 m over a 7.2 m run.
const RAMP = { slope: 1 / 12, rise: 0.6, width: 1, mass: 300 };
const RUN: number = 0.6 * 12;

/** Every corner of a box part, placed by its transform. */
function corners(ramp: Extract<ReturnType<typeof createRampArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"], id: string): IAutoMovieVector3[] {
  const part = ramp.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { transform } = part;
  const { width, height, depth } = part.geometry.shape;
  const out: IAutoMovieVector3[] = [];
  for (const x of [-width / 2, width / 2])
    for (const y of [-height / 2, height / 2])
      for (const z of [-depth / 2, depth / 2]) {
        const r = AutoMovieEngineQuaternion.rotateVector(transform.rotation, { x, y, z });
        out.push({ x: r.x + transform.translation.x, y: r.y + transform.translation.y, z: r.z + transform.translation.z });
      }
  return out;
}

test("lays the slope contact mid-incline, its normal square to the rise over the run", (): void => {
  const ramp = requireArchetypeFixture(createRampArchetype(RAMP));
  const slope = ramp.affordance("slope");
  near(slope.frame.translation, { x: 0, y: 0.3, z: RUN / 2 });
  const length: number = Math.hypot(RUN, 0.6);
  near(AutoMovieEngineQuaternion.rotateVector(slope.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: RUN / length, z: -0.6 / length });
  near(ramp.affordance("top").frame.translation, { x: 0, y: 0.6, z: RUN });
  assert.equal(ramp.properties.mass, 300);
});

test("keeps the incline's upper face in the slope and every corner above the floor", (): void => {
  const ramp = requireArchetypeFixture(createRampArchetype(RAMP));
  const all = corners(ramp, "incline");
  // The four upper corners lie in the plane y = slope * z; the other four sit a slab below it.
  const offsets = all.map(({ y, z }) => y - z / 12).sort((a, b) => b - a);
  for (const offset of offsets.slice(0, 4)) assert.ok(Math.abs(offset) <= 1e-12, `${offset}`);
  for (const { y } of all) assert.ok(y > 0, `${y}`);
});

test("stands the landing on the floor at the top of the run, level with the rise", (): void => {
  const ramp = requireArchetypeFixture(createRampArchetype(RAMP));
  const landing = corners(ramp, "landing");
  assert.equal(Math.min(...landing.map(({ y }) => y)), 0);
  assert.ok(Math.abs(Math.max(...landing.map(({ y }) => y)) - 0.6) <= 1e-12);
  assert.ok(Math.abs(Math.min(...landing.map(({ z }) => z)) - RUN) <= 1e-12);
  near(ramp.affordance("landing").frame.translation, { x: 0, y: 0.6, z: RUN + 1.525 / 2 });
});

test("refuses a slope steeper than ADA 405.2's 1:12", (): void => {
  assert.doesNotThrow(() => requireArchetypeFixture(createRampArchetype(RAMP)));
  assertArchetypeRefused(createRampArchetype({ ...RAMP, slope: 1 / 10 }), { axis: "slope" });
});
