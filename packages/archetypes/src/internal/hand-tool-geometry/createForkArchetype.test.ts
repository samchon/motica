import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { assertArchetypeSurfaces } from "../test/archetypes/assertArchetypeSurfaces";
import { HAND_TOOL_DRAW_TINES } from "./HAND_TOOL_DRAW_TINES";
import { createForkArchetype } from "./createForkArchetype";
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

test("ends the tines at the drawn length, the handle running up to their root", (): void => {
  for (const seed of [0, 1, 2]) {
    const fork = requireArchetypeFixture(createForkArchetype({}, seed));
    const length: number = figure(fork.dimensions, "length");
    const tines = archetypeExtent(fork, "y", ["tines"]);
    close(tines.high, length, `tip ${seed}`);
    close(tines.low, length - HAND_TOOL_DRAW_TINES.length, `root ${seed}`);
    close(archetypeExtent(fork, "x", ["tines"]).size, HAND_TOOL_DRAW_TINES.width, `width ${seed}`);
    close(archetypeExtent(fork, "y", ["handle"]).high, length - HAND_TOOL_DRAW_TINES.length, `handle ${seed}`);
    close(fork.body.mass, figure(fork.dimensions, "mass"), `mass ${seed}`);
  }
});

test("points the working face out along the tines from their tips", (): void => {
  const fork = requireArchetypeFixture(createForkArchetype({}, 1));
  const face: IAutoMovieAffordance = fork.affordance("face");
  near(face.frame.translation, { x: 0, y: figure(fork.dimensions, "length"), z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(face.direction, "along");
  assert.equal(fork.affordance("grip").grip, "precision");
});

test("makes the fork of steel resting at steel's pair on concrete", (): void => {
  // Steel on concrete: 0.52 static, 0.46 kinetic.
  assertArchetypeSurfaces(requireArchetypeFixture(createForkArchetype({}, 1)), { handle: "steel", tines: "steel" }, [0.52, 0.46]);
});
