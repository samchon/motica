import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageCartridgePropArchetype } from "./createStageCartridgePropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const OUNCE: number = 0.45359237 / 16;

test("rolls the paper round the .65 in ball 2.6 in long, a tenth of a 13.2 oz packet", (): void => {
  const cartridge = requireArchetypeFixture(createStageCartridgePropArchetype());
  const paper = cartridge.parts.find((part): boolean => part.id === "paper");
  if (paper?.geometry.type !== "primitive" || paper.geometry.shape.type !== "cylinder" || paper.transform === null) assert.fail("paper");
  assert.ok(Math.abs(paper.geometry.shape.radius - 0.325 * INCH) <= 1e-15);
  assert.ok(Math.abs(paper.geometry.shape.height - 2.6 * INCH) <= 1e-15);
  assert.ok(Math.abs(paper.transform.translation.y - 1.3 * INCH) <= 1e-15);
  assert.ok(Math.abs(cartridge.properties.mass - 1.32 * OUNCE) <= 1e-15);
});

test("pinches it at the middle and marks the torn end at the top", (): void => {
  const cartridge = requireArchetypeFixture(createStageCartridgePropArchetype());
  const grip = cartridge.affordance("grip");
  assert.ok(Math.abs(grip.frame.translation.y - 1.3 * INCH) <= 1e-15);
  assert.equal(grip.grip, "precision");
  assert.ok(Math.abs((grip.aperture ?? Number.NaN) - 0.65 * INCH) <= 1e-15);
  assert.ok(Math.abs(cartridge.affordance("end").frame.translation.y - 2.6 * INCH) <= 1e-15);
});
