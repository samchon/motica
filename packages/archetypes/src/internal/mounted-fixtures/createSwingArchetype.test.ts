import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createSwingArchetype } from "./createSwingArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createSwingArchetype", (): void => {
  test("spaces the posts 60 cm wider than the seat and lays the beam across their tops", (): void => {
    const swing = requireArchetypeFixture(createSwingArchetype({ pivot: 2.4, clearance: 0.4, seatWidth: 0.4, seatDepth: 0.2, grip: 0.6, mass: 100 }));
    // The span is the 0.4 m seat plus 0.6 m: 1 m.
    for (const [id, x] of [
      ["leftPost", 0.5],
      ["rightPost", -0.5],
    ] satisfies [string, number][])
      cylinder(swing.parts, id, 0.04, 2.4, { x, y: 1.2, z: 0 });
    cylinder(swing.parts, "beam", 0.05, 1, { x: 0, y: 2.4, z: 0 });
    const ground = swing.affordance("ground");
    near(ground.frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(ground.width, 1);
    assert.equal(ground.depth, 4.8);
    assert.equal(swing.properties.mass, 100);
  });

  test("refuses a beam lower than its 2 m band", (): void => {
    assertArchetypeRefused(createSwingArchetype({ pivot: 1.9 }));
  });
});

function cylinder(parts: readonly IAutoMovieModelPart[], id: string, radius: number, height: number, centre: IAutoMovieVector3): void {
  const part: IAutoMovieModelPart | undefined = parts.find((candidate): boolean => candidate.id === id);
  assert.ok(part && part.geometry.type === "primitive" && part.geometry.shape.type === "cylinder", id);
  assert.equal(part.geometry.shape.radius, radius);
  assert.ok(Math.abs(part.geometry.shape.height - height) <= 1e-12, id);
  near(part.transform?.translation, centre);
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
