import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import type { HandToolDrawHandleContact } from "./HandToolDrawHandleContact";
import type { IHandToolDrawHandleOptions } from "./IHandToolDrawHandleOptions";
import { handleHandToolDraw } from "./handleHandToolDraw";
import { prepareHandToolDraw } from "./prepareHandToolDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function handle(length: number, radius: number, options?: IHandToolDrawHandleOptions) {
  const { builder } = requireArchetypeFixture(prepareHandToolDraw<"hammer", HandToolDrawHandleContact>("hammer", {}, 1));
  handleHandToolDraw(builder, length, radius, options);
  return builder.build(0.5);
}

test("stands the handle as a cylinder from the origin up its length", (): void => {
  const model = handle(0.3, 0.015);
  const y = archetypeExtent(model, "y", ["handle"]);
  assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - 0.3) <= 1e-12, `${y.low} to ${y.high}`);
  assert.ok(Math.abs(archetypeExtent(model, "x", ["handle"]).size - 0.03) <= 1e-12);
  assert.ok(Math.abs(archetypeExtent(model, "z", ["handle"]).size - 0.03) <= 1e-12);
});

test("grips the upper 0.12 m near the working end, facing -Z along the handle, with the full diameter", (): void => {
  const grip: IAutoMovieAffordance = handle(0.3, 0.015).affordance("grip");
  near(grip.frame.translation, { x: 0, y: 0.3 - 0.06, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: -1 });
  near(AutoMovieEngineQuaternion.rotateVector(grip.frame.rotation, { x: 1, y: 0, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(grip.length, 0.12);
  assert.equal(grip.aperture, 0.03);
  assert.equal(grip.kind, "handle");
  assert.equal(grip.grip, "power");
  assert.equal(grip.symmetry, "half");
});

test("grips a handle shorter than the hand over its own length, at the butt when asked", (): void => {
  const short: IAutoMovieAffordance = handle(0.08, 0.01).affordance("grip");
  assert.equal(short.length, 0.08);
  near(short.frame.translation, { x: 0, y: 0.04, z: 0 });
  near(handle(0.3, 0.015, { atButt: true }).affordance("grip").frame.translation, { x: 0, y: 0.06, z: 0 });
});

test("finishes a steel handle in steel and holds it in a precision, round grip on request", (): void => {
  const plain = handle(0.2, 0.005);
  assert.equal(plain.surface("handle"), null);
  const steel = handle(0.2, 0.005, { steel: true, precision: true, round: true });
  assert.equal(steel.surface("handle"), "steel");
  assert.equal(steel.affordance("grip").grip, "precision");
  assert.equal(steel.affordance("grip").symmetry, "round");
});
