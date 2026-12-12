import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { FOREST_AXE_HEAD_THICKNESS } from "./FOREST_AXE_HEAD_THICKNESS";
import { buildForestAxe } from "./buildForestAxe";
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

function part(masses: Readonly<Record<string, number>>, id: string): number {
  const mass: number | undefined = masses[id];
  assert(mass !== undefined, id);
  return mass;
}

// A 65 cm forest axe with a 9 cm edge and a 16.3 cm head of 0.9 kg, 1.2 kg whole.
const D = { length: 0.65, edge: 0.09, headLength: 0.163, headMass: 0.9, mass: 1.2 };
// The hickory handle's radius from its weight: m = 800 kg/m3 * pi r^2 (length - edge).
const RADIUS: number = Math.sqrt((D.mass - D.headMass) / (Math.PI * 800 * (D.length - D.edge)));

function axe() {
  const { builder } = requireArchetypeFixture(prepareLongImplementDraw<"forestAxe", AutoMovieArchetypeLongTool.Affordance>("forestAxe", {}, 1));
  buildForestAxe(builder, D);
  return builder.build(D.mass);
}

test("sizes the hickory handle from its weight and runs it from the edge's top to the drawn length", (): void => {
  const model = axe();
  close(archetypeExtent(model, "x", ["shaft"]).size, 2 * RADIUS, "handle diameter");
  const shaft = archetypeExtent(model, "y", ["shaft"]);
  close(shaft.low, D.edge, "handle foot");
  close(shaft.high, D.length, "handle top");
});

test("gives the head and the handle their read weights", (): void => {
  const masses = axe().masses;
  close(part(masses, "head"), D.headMass, "head");
  close(part(masses, "shaft"), D.mass - D.headMass, "handle");
});

test("stands the head on the floor, its poll flush with the handle's back and its edge toward +Z", (): void => {
  const model = axe();
  const y = archetypeExtent(model, "y", ["head"]);
  const z = archetypeExtent(model, "z", ["head"]);
  close(y.low, 0, "floor");
  close(y.high, D.edge, "edge height");
  close(z.low, -RADIUS, "poll");
  close(z.high, D.headLength - RADIUS, "bit");
  close(archetypeExtent(model, "x", ["head"]).size, FOREST_AXE_HEAD_THICKNESS, "thickness");
});

test("cuts with the bit facing +Z and holds the handle two-handed over its length", (): void => {
  const model = axe();
  const face: IAutoMovieAffordance = model.affordance("face");
  near(face.frame.translation, { x: 0, y: D.edge / 2, z: D.headLength - RADIUS });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  assert.equal(face.width, D.edge);
  const shaft: IAutoMovieAffordance = model.affordance("shaft");
  near(shaft.frame.translation, { x: 0, y: (D.edge + D.length) / 2, z: 0 });
  close(shaft.aperture ?? NaN, 2 * RADIUS, "aperture");
  close(shaft.length ?? NaN, D.length - D.edge, "length");
  assert.equal(shaft.grip, "two-hand");
});
