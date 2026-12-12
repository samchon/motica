import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createFireHydrantArchetype } from "./createFireHydrantArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

test("stands AMERICAN-Darling's 30.5 in with its operating nut on top", (): void => {
  const hydrant = requireArchetypeFixture(createFireHydrantArchetype({}, 3));
  near(archetypeExtent(hydrant, "y").high, 30.5 * INCH);
  near(hydrant.affordance("nut").frame.translation.y, 30.5 * INCH);
});

test("faces the pumper 8.84 in toward +Z and the hoses 8.48 in toward +X and -X, all 18 in up", (): void => {
  const hydrant = requireArchetypeFixture(createFireHydrantArchetype({}, 3));
  near(hydrant.affordance("pumper").frame.translation.z, 8.84 * INCH);
  near(hydrant.affordance("hoseLeft").frame.translation.x, 8.48 * INCH);
  near(hydrant.affordance("hoseRight").frame.translation.x, -8.48 * INCH);
  for (const part of ["pumper", "hose-left", "hose-right"]) {
    const y = archetypeExtent(hydrant, "y", [part]);
    near((y.low + y.high) / 2, 18 * INCH);
  }
  const barrel: number = archetypeExtent(hydrant, "x", ["barrel"]).high;
  assert.ok(archetypeExtent(hydrant, "z", ["pumper"]).high > barrel);
  assert.ok(archetypeExtent(hydrant, "x", ["hose-left"]).high > barrel);
  assert.ok(archetypeExtent(hydrant, "x", ["hose-right"]).low < -barrel);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
