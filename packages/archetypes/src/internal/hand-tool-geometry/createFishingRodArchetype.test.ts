import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { LONG_IMPLEMENT_DRAW_ROD_GRIP } from "./LONG_IMPLEMENT_DRAW_ROD_GRIP";
import { createFishingRodArchetype } from "./createFishingRodArchetype";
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

test("draws the chosen Daiwa rod at its read length and weight", (): void => {
  // NJX802HFS: 244 cm and 165 g.
  const rod = requireArchetypeFixture(createFishingRodArchetype({ model: "NJX802HFS" }, 1));
  const drawn = archetypeExtent(rod, "y");
  close(drawn.low, 0, "butt");
  close(drawn.high, 2.44, "tip");
  close(rod.body.mass, 0.165, "mass");
});

test("grips the butt over a hand's length and marks the tip at the far end", (): void => {
  const rod = requireArchetypeFixture(createFishingRodArchetype({}, 1));
  const length: number = archetypeExtent(rod, "y").high;
  const grip: IAutoMovieAffordance = rod.affordance("grip");
  near(grip.frame.translation, { x: 0, y: LONG_IMPLEMENT_DRAW_ROD_GRIP / 2, z: 0 });
  assert.equal(grip.length, LONG_IMPLEMENT_DRAW_ROD_GRIP);
  close(grip.aperture ?? NaN, archetypeExtent(rod, "x").size, "aperture");
  const tip: IAutoMovieAffordance = rod.affordance("tip");
  near(tip.frame.translation, { x: 0, y: length, z: 0 });
  assert.equal(tip.direction, "along");
});
