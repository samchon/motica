import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { RAKE_BANDS } from "./RAKE_BANDS";
import { createRakeArchetype } from "./createRakeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

test("draws the length, the head's width and the weight inside their bands", (): void => {
  const B = RAKE_BANDS;
  assert.deepEqual(
    archetypeBandSweep([
      { name: "length", minimum: B.length.minimum, maximum: B.length.maximum, source: B.length.source, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createRakeArchetype({}, s)), "y").high },
      { name: "width", minimum: B.width.minimum, maximum: B.width.maximum, source: B.width.source, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createRakeArchetype({}, s)), "x", ["head"]).size },
      { name: "mass", minimum: B.mass.minimum, maximum: B.mass.maximum, source: B.mass.source, measure: (s: number): number => requireArchetypeFixture(createRakeArchetype({}, s)).body.mass },
    ]),
    [],
  );
});

test("shares the weight 35 % head, 15 % tines and 50 % handle", (): void => {
  const rake = requireArchetypeFixture(createRakeArchetype({}, 1));
  const masses = rake.masses;
  for (const [id, share] of [
    ["head", 0.35],
    ["tines", 0.15],
    ["handle", 0.5],
  ] satisfies ["head" | "tines" | "handle", number][])
    close(masses[id] ?? NaN, share * rake.body.mass, id);
});

test("works the ground with the tines' +Z face across the head's width", (): void => {
  const rake = requireArchetypeFixture(createRakeArchetype({ width: 0.36 }, 1));
  const face: IAutoMovieAffordance = rake.affordance("face");
  near(face.frame.translation, { x: 0, y: 0.005, z: 0.095 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  assert.equal(face.width, 0.36);
  assert.equal(rake.name, "a garden rake");
});

test("drops a hoe's blade 10 cm deep below the head", (): void => {
  const hoe = requireArchetypeFixture(createRakeArchetype({ kind: "hoe" }, 1));
  const blade = archetypeExtent(hoe, "y", ["tines"]);
  close(blade.size, 0.1, "blade");
  close(blade.low, -0.07, "blade foot");
  assert.equal(hoe.name, "a hoe");
});
