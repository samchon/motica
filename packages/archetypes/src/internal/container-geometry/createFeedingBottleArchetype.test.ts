import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieAffordance, IAutoMovieVector3 } from "@automovie/interface";

import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { FEEDING_BOTTLE_BANDS } from "./FEEDING_BOTTLE_BANDS";
import { createFeedingBottleArchetype } from "./createFeedingBottleArchetype";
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

test("draws the bottle's height and weight inside their bands", (): void => {
  assert.deepEqual(
    archetypeBandSweep([
      { name: "height", ...FEEDING_BOTTLE_BANDS.height, measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createFeedingBottleArchetype({}, s)), "y").high },
      { name: "mass", ...FEEDING_BOTTLE_BANDS.mass, measure: (s: number): number => requireArchetypeFixture(createFeedingBottleArchetype({}, s)).body.mass },
    ]),
    [],
  );
});

test("tops a 6 cm barrel with a 3 cm teat and weighs the barrel nine times the teat", (): void => {
  const bottle = requireArchetypeFixture(createFeedingBottleArchetype({ height: 0.18 }, 1));
  close(archetypeExtent(bottle, "y", ["barrel"]).high, 0.15, "barrel");
  close(archetypeExtent(bottle, "x", ["barrel"]).size, 0.06, "barrel diameter");
  close(archetypeExtent(bottle, "y", ["teat"]).low, 0.15, "teat root");
  const masses = bottle.masses;
  close((masses.barrel ?? NaN) / (masses.teat ?? NaN), 9, "barrel over teat");
});

test("holds the barrel's whole length round its middle and feeds from the teat's tip", (): void => {
  const bottle = requireArchetypeFixture(createFeedingBottleArchetype({ height: 0.18 }, 1));
  const grip: IAutoMovieAffordance = bottle.affordance("grip");
  near(grip.frame.translation, { x: 0, y: 0.075, z: 0 });
  close(grip.length ?? NaN, 0.15, "grip length");
  assert.equal(grip.aperture, 0.06);
  near(bottle.affordance("teat").frame.translation, { x: 0, y: 0.18, z: 0 });
});
