import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { LongImplementDrawGroundToolBuilt } from "./LongImplementDrawGroundToolBuilt";
import { groundToolLongImplementDraw } from "./groundToolLongImplementDraw";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";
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

// A square-mouth shovel's blade under a 1.1 m shaft.
const HEAD = { width: 0.25, height: 0.3, depth: 0.03, color: "#6f7378", density: 7.8 };
const SHAFT = { radius: 0.017, top: 1.1 };

function tool() {
  const { builder } = requireArchetypeFixture(prepareLongImplementDraw<"shovel", LongImplementDrawGroundToolBuilt>("shovel", {}, 1));
  groundToolLongImplementDraw(builder, HEAD, SHAFT);
  return builder.build(2.5);
}

test("stands the head on the ground and the shaft from the head's top to the shaft's end", (): void => {
  const model = tool();
  const head = { x: archetypeExtent(model, "x", ["head"]), y: archetypeExtent(model, "y", ["head"]), z: archetypeExtent(model, "z", ["head"]) };
  close(head.x.size, HEAD.width, "head width");
  close(head.y.low, 0, "head foot");
  close(head.y.high, HEAD.height, "head top");
  close(head.z.size, HEAD.depth, "head depth");
  const shaft = archetypeExtent(model, "y", ["shaft"]);
  close(shaft.low, HEAD.height, "shaft foot");
  close(shaft.high, SHAFT.top, "shaft top");
  close(archetypeExtent(model, "x", ["shaft"]).size, 2 * SHAFT.radius, "shaft diameter");
});

test("weighs the head by its relative density against the wooden shaft", (): void => {
  const model = tool();
  const head: number = HEAD.width * HEAD.height * HEAD.depth * HEAD.density;
  const shaft: number = Math.PI * SHAFT.radius ** 2 * (SHAFT.top - HEAD.height);
  const masses = model.masses;
  assert(masses.head !== undefined && masses.shaft !== undefined);
  close(masses.head / masses.shaft, head / shaft, "head over shaft");
  close(masses.head + masses.shaft, 2.5, "total");
});

test("faces the working face down at the ground, as wide as the head", (): void => {
  const face: IAutoMovieAffordance = tool().affordance("face");
  near(face.frame.translation, { x: 0, y: 0, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: -1, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
  assert.equal(face.kind, "surface");
  assert.equal(face.direction, "normal");
  assert.equal(face.width, HEAD.width);
});

test("holds the shaft two-handed at its midpoint over its whole bare length", (): void => {
  const shaft: IAutoMovieAffordance = tool().affordance("shaft");
  near(shaft.frame.translation, { x: 0, y: (HEAD.height + SHAFT.top) / 2, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(shaft.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
  near(AutoMovieEngineQuaternion.rotateVector(shaft.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(shaft.kind, "bar");
  assert.equal(shaft.grip, "two-hand");
  assert.equal(shaft.symmetry, "round");
  assert.equal(shaft.aperture, 2 * SHAFT.radius);
  close(shaft.length ?? NaN, SHAFT.top - HEAD.height, "shaft length");
});
