import assert from "node:assert/strict";
import { test } from "vitest";
import { createPracticeBatonArchetype } from "./createPracticeBatonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

test("makes one shaft from the butt to the model's length at the baton's 1.25 in diameter", (): void => {
  const baton = requireArchetypeFixture(createPracticeBatonArchetype({ model: "mp24" }));
  const shaft = baton.parts.find((candidate): boolean => candidate.id === "shaft");
  if (shaft?.geometry.type !== "primitive" || shaft.geometry.shape.type !== "cylinder" || shaft.transform === null) assert.fail("shaft");
  assert.ok(Math.abs(shaft.geometry.shape.height - 24 * INCH) <= 1e-15);
  assert.ok(Math.abs(shaft.transform.translation.y - 12 * INCH) <= 1e-15);
  assert.ok(Math.abs(shaft.geometry.shape.radius - 0.625 * INCH) <= 1e-15);
});

test("weighs between the read wooden and polycarbonate batons and grips one hand 8 cm up", (): void => {
  for (const seed of [0, 1, 2]) {
    const baton = requireArchetypeFixture(createPracticeBatonArchetype({}, seed));
    const ounces: number = baton.properties.mass / (0.45359237 / 16);
    assert.ok(ounces >= 13 - 1e-9 && ounces <= 21.6 + 1e-9, `${seed}`);
    const grip = baton.affordance("grip");
    assert.equal(grip.frame.translation.y, 0.08);
    assert.equal(grip.length, 0.12);
    assert.equal(grip.grip, "power");
  }
});
