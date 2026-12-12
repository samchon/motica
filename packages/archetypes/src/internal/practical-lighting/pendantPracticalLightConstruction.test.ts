import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { pendantPracticalLightConstruction } from "./pendantPracticalLightConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
// IKEA SKURUP: a 15 in shade 11 in high on a 4 ft 11 in cord.
const SHADE: number = 15 * INCH;
const HEIGHT: number = 11 * INCH;
const CORD: number = 59 * INCH;

describe("pendantPracticalLightConstruction", (): void => {
  test("hangs SKURUP's shade on its cord from the hook at the origin, mouth down", (): void => {
    const pendant = requireArchetypeFixture(pendantPracticalLightConstruction({}));
    cylinder(pendant.parts, "cord", 0.003, CORD, { x: 0, y: -CORD / 2, z: 0 });
    cylinder(pendant.parts, "shade", SHADE / 2, HEIGHT, { x: 0, y: -CORD - HEIGHT / 2, z: 0 });
    near(pendant.affordance("hook").frame.translation, { x: 0, y: 0, z: 0 });
    near(pendant.affordance("light").frame.translation, { x: 0, y: -CORD - HEIGHT, z: 0 });
  });

  test("pinches the shade around its middle and weighs the lamp at its band's midpoint unseeded", (): void => {
    const pendant = requireArchetypeFixture(pendantPracticalLightConstruction({}));
    const grip = pendant.affordance("grip");
    near(grip.frame.translation, { x: 0, y: -CORD - HEIGHT / 2, z: 0 });
    assert.equal(grip.grip, "precision");
    assert.ok(Math.abs((grip.aperture ?? NaN) - SHADE) <= 1e-12);
    assert.ok(Math.abs(pendant.properties.mass - 1.36) <= 1e-12);
  });
});

function cylinder(parts: readonly IAutoMovieModelPart[], id: string, radius: number, height: number, centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", id);
  assert.ok(Math.abs(part.geometry.shape.radius - radius) <= 1e-12, id);
  assert.ok(Math.abs(part.geometry.shape.height - height) <= 1e-12, id);
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
