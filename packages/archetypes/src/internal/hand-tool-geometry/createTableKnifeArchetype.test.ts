import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { HAND_TOOL_DRAW_KNIFE_THICKNESS } from "./HAND_TOOL_DRAW_KNIFE_THICKNESS";
import { createTableKnifeArchetype } from "./createTableKnifeArchetype";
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

test("draws each read knife whole, its blade beyond the handle", (): void => {
  // The two read knives: length, blade, blade width and mass.
  for (const [model, length, blade, width, mass] of [
    ["eichenlaub", 0.225, 0.125, 0.017, 0.06],
    ["robertWelch", 0.246, 0.12, 0.021, 0.13],
  ] satisfies ["eichenlaub" | "robertWelch", number, number, number, number][]) {
    const knife = requireArchetypeFixture(createTableKnifeArchetype({ model }, 1));
    const drawn = archetypeExtent(knife, "y", ["blade"]);
    close(drawn.high, length, `${model} length`);
    close(drawn.size, blade, `${model} blade`);
    close(archetypeExtent(knife, "z", ["blade"]).size, width, `${model} width`);
    close(archetypeExtent(knife, "x", ["blade"]).size, width * HAND_TOOL_DRAW_KNIFE_THICKNESS, `${model} thickness`);
    close(archetypeExtent(knife, "y", ["handle"]).high, length - blade, `${model} handle`);
    close(knife.body.mass, mass, `${model} mass`);
  }
});

test("lays the cutting edge along +Z at mid-blade over the blade's length", (): void => {
  const knife = requireArchetypeFixture(createTableKnifeArchetype({ model: "eichenlaub" }, 1));
  const face: IAutoMovieAffordance = knife.affordance("face");
  near(face.frame.translation, { x: 0, y: 0.1 + 0.125 / 2, z: 0.017 / 2 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(face.kind, "ledge");
  assert.equal(face.length, 0.125);
  assert.equal(knife.affordance("grip").grip, "precision");
});
