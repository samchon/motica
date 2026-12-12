import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createTapArchetype } from "./createTapArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createTapArchetype", (): void => {
  test("stands the body to its height and reaches the 20 mm spout out from the outlet height", (): void => {
    const tap = requireArchetypeFixture(createTapArchetype({ height: 0.15, diameter: 0.04, reach: 0.108, outlet: 0.07, mass: 1 }));
    cylinder(tap.parts, "body", 0.02, 0.15, { x: 0, y: 0.075, z: 0 });
    cylinder(tap.parts, "spout", 0.01, 0.108, { x: 0, y: 0.08, z: 0.054 });
    const lever: IAutoMovieModelPart | undefined = tap.parts.find((part): boolean => part.id === "lever");
    assert.ok(lever && lever.geometry.type === "primitive" && lever.geometry.shape.type === "box");
    assert.deepEqual([lever.geometry.shape.width, lever.geometry.shape.height, lever.geometry.shape.depth], [0.015, 0.012, 0.09]);
    near(lever.transform?.translation, { x: 0, y: 0.156, z: -0.02 });
    assert.equal(tap.properties.mass, 1);
  });

  test("turns the lever on its top a quarter turn and pours from the spout's lower lip at its tip", (): void => {
    const tap = requireArchetypeFixture(createTapArchetype({ height: 0.15, diameter: 0.04, reach: 0.108, outlet: 0.07, mass: 1 }));
    const lever = tap.affordance("lever");
    near(lever.frame.translation, { x: 0, y: 0.162, z: 0 });
    assert.equal(lever.travel, 90);
    assert.equal(lever.aperture, 0.015);
    assert.deepEqual(lever.parts, ["lever"]);
    near(tap.affordance("spout").frame.translation, { x: 0, y: 0.07, z: 0.098 });
  });

  test("refuses a reach past Grohe's 109 mm", (): void => {
    assertArchetypeRefused(createTapArchetype({ reach: 0.2 }));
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
