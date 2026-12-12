import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createStagePrimingWireArchetype } from "./createStagePrimingWireArchetype";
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

// The field wire: a 2 in ring on an 8 in stem of 0.175 in wire.
const INCH: number = AutoMovieArchetypeUnits.INCH;
const RING: number = 2 * INCH;
const WIRE: number = 0.175 * INCH;

test("stands the ring on the origin and the stem from the ring to the 10 in point", (): void => {
  const wire = requireArchetypeFixture(createStagePrimingWireArchetype({}, 1));
  const ring = archetypeExtent(wire, "y", ["ring"]);
  close(ring.low, 0, "ring foot");
  close(ring.high, RING, "ring top");
  close(archetypeExtent(wire, "x", ["ring"]).size, WIRE, "ring wire");
  const stem = archetypeExtent(wire, "y", ["stem"]);
  close(stem.low, RING, "stem root");
  close(stem.high, 10 * INCH, "point");
  close(archetypeExtent(wire, "x", ["stem"]).size, WIRE, "stem wire");
});

test("weighs the garrison wire's 0.08 lb scaled by the wire in each", (): void => {
  const length = (stem: number): number => stem + Math.PI * (RING - WIRE);
  const mass: number = (0.08 * AutoMovieArchetypeUnits.POUND * length(8 * INCH)) / length(14 * INCH);
  assert.ok(Math.abs(requireArchetypeFixture(createStagePrimingWireArchetype({}, 1)).body.mass - mass) <= 1e-15);
});

test("pinches the ring in a precision grip and points the face out of the stem's tip", (): void => {
  const wire = requireArchetypeFixture(createStagePrimingWireArchetype({}, 1));
  const grip: IAutoMovieAffordance = wire.affordance("grip");
  near(grip.frame.translation, { x: 0, y: RING / 2, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 1, y: 0, z: 0 });
  assert.equal(grip.grip, "precision");
  assert.equal(grip.aperture, WIRE);
  assert.equal(grip.length, RING);
  const face: IAutoMovieAffordance = wire.affordance("face");
  near(face.frame.translation, { x: 0, y: 10 * INCH, z: 0 });
  assert.equal(face.direction, "along");
  assert.equal(wire.surface("stem"), "steel");
});
