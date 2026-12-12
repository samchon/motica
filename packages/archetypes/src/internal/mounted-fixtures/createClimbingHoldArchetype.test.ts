import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieVector3 } from "@automovie/interface";

import { createClimbingHoldArchetype } from "./createClimbingHoldArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("createClimbingHoldArchetype", (): void => {
  test("projects the ledge off the wall and puts the hook grip on its outer top edge", (): void => {
    const hold = requireArchetypeFixture(createClimbingHoldArchetype({ width: 0.2, rise: 0.05, depth: 0.1, mass: 1 }));
    const ledge: IAutoMovieModelPart | undefined = hold.parts.find((part): boolean => part.id === "ledge");
    assert.ok(ledge && ledge.geometry.type === "primitive" && ledge.geometry.shape.type === "box");
    assert.deepEqual(
      [ledge.geometry.shape.width, ledge.geometry.shape.height, ledge.geometry.shape.depth],
      [0.2, 0.05, 0.1],
    );
    near(ledge.transform?.translation, { x: 0, y: 0.025, z: 0.05 });
    const grip = hold.affordance("grip");
    near(grip.frame.translation, { x: 0, y: 0.05, z: 0.1 });
    assert.equal(grip.length, 0.2);
    assert.equal(grip.grip, "hook");
    const toe = hold.affordance("toe");
    near(toe.frame.translation, { x: 0, y: 0.05, z: 0.05 });
    assert.equal(toe.width, 0.2);
    assert.equal(toe.depth, 0.1);
    assert.equal(hold.properties.mass, 1);
  });

  test("refuses a fixed width past its 28 cm profile", (): void => {
    assertArchetypeRefused(createClimbingHoldArchetype({ width: 0.3 }));
  });
});

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(
    actual !== undefined && vclose(actual, expected, 1e-12),
    `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  );
}
