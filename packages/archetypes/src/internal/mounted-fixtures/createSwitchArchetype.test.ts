import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createSwitchArchetype } from "./createSwitchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createSwitchArchetype", (): void => {
  test("sets a Decora rocker's face on a plate 3 cm larger and presses it at the face's front", (): void => {
    const rocker = requireArchetypeFixture(createSwitchArchetype({ kind: "rocker", height: 1.1, size: 0.105, width: 0.04, travel: 0.003, mass: 0.08 }));
    assert.equal(rocker.name, "light switch");
    box(rocker.parts, "plate", [0.07, 0.135, 0.004], { x: 0, y: 1.1, z: 0.002 });
    box(rocker.parts, "face", [0.04, 0.105, 0.006], { x: 0, y: 1.1, z: 0.007 });
    const press = rocker.affordance("press");
    near(press.frame.translation, { x: 0, y: 1.1, z: 0.01 });
    assert.equal(press.travel, 0.003);
    assert.deepEqual(press.parts, ["face"]);
    assert.equal(rocker.properties.mass, 0.08);
  });

  test("turns a call button's face as a disc of its diameter standing 4 to 10 mm off the wall", (): void => {
    const button = requireArchetypeFixture(createSwitchArchetype({ kind: "button", height: 1, size: 0.025, width: 0.025, travel: 0.002, mass: 0.06 }));
    assert.equal(button.name, "call button");
    const face: IAutoMovieModelPart | undefined = button.parts.find((part): boolean => part.id === "face");
    assert.ok(face && face.geometry.type === "primitive" && face.geometry.shape.type === "cylinder");
    assert.equal(face.geometry.shape.radius, 0.0125);
    assert.ok(Math.abs(face.geometry.shape.height - 0.006) <= 1e-12);
    near(face.transform?.translation, { x: 0, y: 1, z: 0.007 });
    box(button.parts, "plate", [0.055, 0.055, 0.004], { x: 0, y: 1, z: 0.002 });
  });

  test("refuses a rocker size another kind's band admits", (): void => {
    assertArchetypeRefused(createSwitchArchetype({ kind: "rocker", size: 0.025 }));
  });
});

function box(parts: readonly IAutoMovieModelPart[], id: string, sides: readonly [number, number, number], centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { width, height, depth } = part.geometry.shape;
  [width, height, depth].forEach((got: number, axis: number): void =>
    assert.ok(Math.abs(got - (sides[axis] ?? NaN)) <= 1e-12, `${id}: ${got}, ${sides[axis]} expected`),
  );
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
