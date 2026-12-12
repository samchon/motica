import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createHammerArchetype } from "./createHammerArchetype";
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

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("caps the drawn length with a 3 cm head across the handle's top", (): void => {
  for (const seed of [0, 1, 2]) {
    const hammer = requireArchetypeFixture(createHammerArchetype({}, seed));
    const length: number = figure(hammer.dimensions, "length");
    const head = archetypeExtent(hammer, "y", ["head"]);
    close(head.high, length, `top ${seed}`);
    close(head.low, length - 0.03, `head ${seed}`);
    close(archetypeExtent(hammer, "y", ["handle"]).high, length - 0.03, `handle ${seed}`);
    close(hammer.body.mass, figure(hammer.dimensions, "mass"), `mass ${seed}`);
  }
});

test("makes the steel head the heavier part though the handle is the larger", (): void => {
  const masses = requireArchetypeFixture(createHammerArchetype({}, 1)).masses;
  assert(masses.head !== undefined && masses.handle !== undefined);
  assert.ok(masses.head > masses.handle, `${masses.head} over ${masses.handle}`);
});

test("strikes with the head's +Z face and grips the handle at its butt", (): void => {
  const hammer = requireArchetypeFixture(createHammerArchetype({}, 1));
  const length: number = figure(hammer.dimensions, "length");
  const face: IAutoMovieAffordance = hammer.affordance("face");
  near(face.frame.translation, { x: 0, y: length - 0.015, z: 0.055 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  near(hammer.affordance("grip").frame.translation, { x: 0, y: 0.06, z: 0 });
  assert.equal(hammer.affordance("grip").grip, "power");
});
