import assert from "node:assert/strict";
import { test } from "vitest";
import { createKettlebellArchetype } from "./createKettlebellArchetype";
import { KETTLEBELL_WINDOW } from "./KETTLEBELL_WINDOW";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const ROUNDING: number = 1e-12;

test("rests the body on the floor and tops the handle at the bell's height", (): void => {
  for (const seed of [0, 4]) {
    const model = requireArchetypeFixture(createKettlebellArchetype({}, seed));
    const { diameter, handleDiameter, height } = model.dimensions;
    assert.ok(diameter !== undefined && handleDiameter !== undefined && height !== undefined);
    const body = model.parts.find(({ id }) => id === "body");
    assert.ok(body?.geometry.type === "primitive" && body.geometry.shape.type === "sphere" && body.transform);
    assert.ok(Math.abs(body.transform.translation.y - body.geometry.shape.radius) <= ROUNDING);
    const grip = model.affordances.find(({ id }) => id === "grip");
    assert.ok(grip);
    // The handle's axis lies a handle radius under the top.
    assert.ok(Math.abs(grip.frame.translation.y + handleDiameter / 2 - height) <= ROUNDING);
    assert.equal(grip.aperture, handleDiameter);
  }
});

test("spreads the horns a handle radius outside the hand's window, from the handle to the body's middle", (): void => {
  const model = requireArchetypeFixture(createKettlebellArchetype({ diameter: 0.21, handleDiameter: 0.035, height: 0.28 }, 1));
  const horn = model.parts.find(({ id }) => id === "horn-left");
  assert.ok(horn?.transform && horn.geometry.type === "primitive" && horn.geometry.shape.type === "cylinder");
  assert.ok(Math.abs(horn.transform.translation.x - (KETTLEBELL_WINDOW / 2 + 0.0175)) <= ROUNDING);
  // From y = 0.28 - 0.0175 down to the body's centre at 0.105.
  assert.ok(Math.abs(horn.geometry.shape.height - (0.2625 - 0.105)) <= ROUNDING);
});

test("refuses a fixed dimension outside its band", (): void => {
  assertArchetypeRefused(createKettlebellArchetype({ height: 1 }, 1), { archetype: "kettlebell", axis: "height", value: 1 });
});
