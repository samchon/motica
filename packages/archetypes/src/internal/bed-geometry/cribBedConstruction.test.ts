import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { cribBedConstruction } from "./cribBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = AutoMovieArchetypeUnits.INCH;

describe("cribBedConstruction", (): void => {
  test("builds a crib at the fixed interior and mass", (): void => {
    const crib = requireArchetypeFixture(cribBedConstruction({ mass: 30, width: 28 * INCH, length: 52 * INCH }, 7));
    assert.equal(crib.properties.mass, 30);
    const surface = crib.affordance("surface");
    assert.equal(surface.width, 28 * INCH);
    assert.equal(surface.depth, 52 * INCH);
  });

  test("refuses an interior wider than 28 5/8 in (16 CFR 1508.3)", (): void => {
    assertArchetypeRefused(cribBedConstruction({ width: 29 * INCH }, 7), { axis: "width" });
  });
});
