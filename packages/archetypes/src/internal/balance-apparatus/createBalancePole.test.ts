import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBalancePole } from "./createBalancePole";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createBalancePole", (): void => {
  test("lays the pole along X, centred on the origin, at its drawn length and diameter", (): void => {
    const pole = requireArchetypeFixture(createBalancePole({ length: 8, diameter: 0.03 }, 1));
    near(archetypeExtent(pole, "x").size, 8, "length");
    near(archetypeExtent(pole, "x").low + archetypeExtent(pole, "x").high, 0, "centred");
    near(archetypeExtent(pole, "y").size, 0.03, "diameter");
  });

  test("holds the pole with the hands the grip apart, mirrored about the middle", (): void => {
    const pole = requireArchetypeFixture(createBalancePole({ grip: 0.7, diameter: 0.03 }, 2));
    near(pole.affordance("leftGrip").frame.translation.x, 0.35, "left hand");
    near(pole.affordance("rightGrip").frame.translation.x, -0.35, "right hand");
    for (const id of ["leftGrip", "rightGrip"] satisfies ("leftGrip" | "rightGrip")[]) assert.equal(pole.affordance(id).aperture, 0.03);
  });

  test("refuses a pole longer than its band", (): void => {
    assertArchetypeRefused(createBalancePole({ length: 12 }, 1));
  });
});
