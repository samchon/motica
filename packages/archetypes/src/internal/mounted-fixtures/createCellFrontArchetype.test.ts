import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeCellFront } from "../../architecture/AutoMovieArchetypeCellFront";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createCellFrontArchetype } from "./createCellFrontArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;
const FOOT: number = AutoMovieArchetypeUnits.FOOT;

test("centres as many 7/8 in bars at 4 in centres as fit the cell's width", (): void => {
  // The first bar's section, then one 4 in centre per further bar: 7 across Illinois 720.160's 2 ft 4 in door, 24 across 8 ft.
  for (const [width, count] of [
    [28 * INCH, 7],
    [8 * FOOT, 24],
  ] satisfies [number, number][]) {
    assert.equal(Math.floor((width - (7 / 8) * INCH) / (4 * INCH)) + 1, count);
    const front = requireArchetypeFixture(createCellFrontArchetype({ width }, 3));
    assert.equal(front.affordances.length, count);
    near(front.affordance("bar1").frame.translation.x + front.affordance(`bar${count}`).frame.translation.x, 0);
  }
});

test("stands the reference grille's bars 8 ft tall at 4 in centres", (): void => {
  const front = requireArchetypeFixture(createCellFrontArchetype(AutoMovieArchetypeCellFront.REFERENCE, 3));
  near(archetypeExtent(front, "y").high, 8 * FOOT);
  near(archetypeExtent(front, "x", ["bar-1"]).size, (7 / 8) * INCH);
  near(front.affordance("bar2").frame.translation.x - front.affordance("bar1").frame.translation.x, 4 * INCH);
  near(front.affordance("bar7").length ?? NaN, 8 * FOOT);
});

test("refuses a width too narrow for two bars on width", (): void => {
  assertArchetypeRefused(createCellFrontArchetype({ width: 4 * INCH }), { axis: "width" });
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
