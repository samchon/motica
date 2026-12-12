import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeSurfaces } from "../test/archetypes/assertArchetypeSurfaces";
import { HAND_TOOL_DRAW_BOWL } from "./HAND_TOOL_DRAW_BOWL";
import { createSpoonArchetype } from "./createSpoonArchetype";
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

test("ends the bowl's far rim at the drawn length, the handle running up to the bowl", (): void => {
  for (const seed of [0, 1, 2, 3]) {
    const spoon = requireArchetypeFixture(createSpoonArchetype({}, seed));
    const length: number = figure(spoon.dimensions, "length");
    close(archetypeExtent(spoon, "y").high, length, `length ${seed}`);
    close(archetypeExtent(spoon, "y", ["bowl"]).low, length - 2 * HAND_TOOL_DRAW_BOWL, `bowl ${seed}`);
    close(archetypeExtent(spoon, "y", ["handle"]).high, length - 2 * HAND_TOOL_DRAW_BOWL, `handle ${seed}`);
    close(archetypeExtent(spoon, "x", ["handle"]).size, figure(spoon.dimensions, "gripDiameter"), `grip ${seed}`);
    close(spoon.body.mass, figure(spoon.dimensions, "mass"), `mass ${seed}`);
  }
});

test("faces the bowl's hollow toward +Z at its centre and holds the handle in a precision grip", (): void => {
  const spoon = requireArchetypeFixture(createSpoonArchetype({ length: 0.15 }, 1));
  const face: IAutoMovieAffordance = spoon.affordance("face");
  near(face.frame.translation, { x: 0, y: 0.15 - HAND_TOOL_DRAW_BOWL, z: 0.001 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  assert.equal(face.direction, "normal");
  assert.equal(spoon.affordance("grip").grip, "precision");
});

test("makes the spoon of steel resting at steel's pair on concrete", (): void => {
  // Steel on concrete: 0.52 static, 0.46 kinetic.
  assertArchetypeSurfaces(requireArchetypeFixture(createSpoonArchetype({}, 1)), { handle: "steel", bowl: "steel" }, [0.52, 0.46]);
});
