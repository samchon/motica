import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { BedConstructionGurneyContact } from "./BedConstructionGurneyContact";
import { drawBedConstruction } from "./drawBedConstruction";
import { gurneyCareBedConstruction } from "./gurneyCareBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = AutoMovieArchetypeUnits.INCH;
const SIDES: readonly ["leftSide" | "rightSide", number][] = [
  ["leftSide", 1],
  ["rightSide", -1],
];

function near(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-9, `${label}: ${actual}, ${expected} expected`);
}

describe("gurneyCareBedConstruction", (): void => {
  test("raises a Prime stretcher's 0.14 m mattress on its litter over its 20 cm casters touching the floor", (): void => {
    const { builder, d } = requireArchetypeFixture(drawBedConstruction<BedConstructionGurneyContact>("gurney", { litter: 0.6 }, 5));
    gurneyCareBedConstruction(builder, d);
    const gurney = builder.build(100);
    const surface = gurney.affordance("surface");
    near(surface.frame.translation.y, 0.6 + 0.14, "surface top");
    assert.equal(surface.width, 26 * INCH);
    assert.equal(surface.depth, 75.25 * INCH);
    near(archetypeExtent(gurney, "y").low, 0, "caster bottoms");
    near(archetypeExtent(gurney, "z").size, 85 * INCH, "overall length");
    near(archetypeExtent(gurney, "x").size, 26 * INCH, "overall width");
    // The Prime sheet's "Caster diameter 8" (20 cm)", read by its metric figure.
    near(archetypeExtent(gurney, "y", ["caster-1"]).size, 0.2, "caster diameter");
    for (const [id, sign] of SIDES) near(gurney.affordance(id).frame.translation.x, (sign * 26 * INCH) / 2, id);
  });
});
