import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { standingPracticalLightConstruction } from "./standingPracticalLightConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("standingPracticalLightConstruction", (): void => {
  test("stands a table lamp's 0.3 m stem on a plate a tenth of its 0.15 m base, the shade to 0.41 m", (): void => {
    const lamp = requireArchetypeFixture(standingPracticalLightConstruction("tableLamp", {}));
    cylinder(lamp.parts, "base", 0.075, 0.015, { x: 0, y: 0.0075, z: 0 });
    cylinder(lamp.parts, "stem", 0.006, 0.285, { x: 0, y: 0.1575, z: 0 });
    cylinder(lamp.parts, "shade", 0.095, 0.15, { x: 0, y: 0.335, z: 0 });
    const grip = lamp.affordance("grip");
    near(grip.frame.translation, { x: 0, y: 0.335, z: 0 });
    assert.equal(grip.aperture, 0.19);
    near(lamp.affordance("light").frame.translation, { x: 0, y: 0.3, z: 0 });
  });

  test("weighs the shade its own 0.19 kg and splits the base's 0.62 kg between plate and stem by volume", (): void => {
    const lamp = requireArchetypeFixture(standingPracticalLightConstruction("tableLamp", {}));
    const { base = NaN, stem = NaN, shade = NaN } = lamp.masses;
    assert.ok(Math.abs(shade - 0.19) <= 1e-9, `shade ${shade}`);
    assert.ok(Math.abs(base + stem - 0.62) <= 1e-9, `base and stem ${base + stem}`);
    // Plate 0.075² × 0.015 against stem 0.006² × 0.285.
    assert.ok(Math.abs(base / stem - (0.075 ** 2 * 0.015) / (0.006 ** 2 * 0.285)) <= 1e-9);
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
