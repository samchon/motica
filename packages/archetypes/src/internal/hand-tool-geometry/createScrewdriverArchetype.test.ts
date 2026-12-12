import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createScrewdriverArchetype } from "./createScrewdriverArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12,
    `${JSON.stringify(actual)} is not ${JSON.stringify(expected)}`,
  );
}

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

// The read screwdriver: 8.25 in long with a 4 in blade, 4 oz.
const INCH: number = AutoMovieArchetypeUnits.INCH;

test("runs the shank from the handle's top to the read length", (): void => {
  const screwdriver = requireArchetypeFixture(createScrewdriverArchetype({}, 1));
  const shank = archetypeExtent(screwdriver, "y", ["shank"]);
  close(shank.high, 8.25 * INCH, "tip");
  close(shank.low, 4.25 * INCH, "shank root");
  close(archetypeExtent(screwdriver, "y", ["handle"]).high, 4.25 * INCH, "handle");
  close(screwdriver.body.mass, 4 * AutoMovieArchetypeUnits.OUNCE, "mass");
});

test("points the working face out of the tip and holds the handle round", (): void => {
  const screwdriver = requireArchetypeFixture(createScrewdriverArchetype({}, 1));
  const face: IAutoMovieAffordance = screwdriver.affordance("face");
  near(face.frame.translation, { x: 0, y: 8.25 * INCH, z: 0 });
  near(AutoMovieEngineQuaternion.rotateVector(face.frame.rotation, { x: 0, y: 1, z: 0 }), { x: 0, y: 1, z: 0 });
  assert.equal(face.direction, "along");
  assert.equal(screwdriver.affordance("grip").symmetry, "round");
});
