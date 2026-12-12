import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createRoundaboutArchetype } from "./createRoundaboutArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createRoundaboutArchetype", (): void => {
  test("stands the spindle up to the disc's underside and clears a metre of ground around the rim", (): void => {
    const base = requireArchetypeFixture(createRoundaboutArchetype({ radius: 1, height: 0.15, mass: 50 }));
    const spindle: IAutoMovieModelPart | undefined = base.parts.find((part): boolean => part.id === "spindle");
    assert.ok(spindle && spindle.geometry.type === "primitive" && spindle.geometry.shape.type === "cylinder");
    assert.equal(spindle.geometry.shape.radius, 0.06);
    assert.ok(Math.abs(spindle.geometry.shape.height - 0.12) <= 1e-12);
    near(spindle.transform?.translation, { x: 0, y: 0.06, z: 0 });
    const ground = base.affordance("ground");
    near(ground.frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(ground.width, 4);
    assert.equal(ground.depth, 4);
    assert.equal(base.properties.mass, 50);
  });

  test("refuses a platform higher than its 20 cm band", (): void => {
    assertArchetypeRefused(createRoundaboutArchetype({ height: 0.3 }));
  });
});

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
