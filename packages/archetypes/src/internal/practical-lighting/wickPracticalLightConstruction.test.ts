import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { wickPracticalLightConstruction } from "./wickPracticalLightConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("wickPracticalLightConstruction", (): void => {
  test("stands a 255 mm taper 22 mm across, pinched along its whole length and lit at its top", (): void => {
    const candle = requireArchetypeFixture(wickPracticalLightConstruction("candle", {}));
    cylinder(candle.parts, "shaft", 0.011, 0.255, { x: 0, y: 0.1275, z: 0 });
    assert.equal(candle.parts.some((part): boolean => part.id === "head"), false);
    const grip = candle.affordance("grip");
    near(grip.frame.translation, { x: 0, y: 0.1275, z: 0 });
    assert.equal(grip.grip, "precision");
    assert.equal(grip.aperture, 0.022);
    assert.ok(Math.abs((grip.length ?? NaN) - 0.255) <= 1e-12);
    near(candle.affordance("light").frame.translation, { x: 0, y: 0.255, z: 0 });
    assert.equal(candle.properties.mass, 0.0645);
  });

  test("caps a fire torch's shaft with its 65 mm wick head and grips only the shaft below it", (): void => {
    const torch = requireArchetypeFixture(wickPracticalLightConstruction("fireTorch", { length: 0.5, diameter: 0.035, mass: 0.25 }));
    cylinder(torch.parts, "shaft", 0.0175, 0.5, { x: 0, y: 0.25, z: 0 });
    cylinder(torch.parts, "head", 0.0325, 0.065, { x: 0, y: 0.4675, z: 0 });
    const grip = torch.affordance("grip");
    assert.equal(grip.grip, "power");
    assert.ok(Math.abs((grip.length ?? NaN) - 0.435) <= 1e-12);
    near(torch.affordance("light").frame.translation, { x: 0, y: 0.5, z: 0 });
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
