import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createSaloonDoorArchetype } from "./createSaloonDoorArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;
const THICK: number = 0.75 * INCH;

test("draws every maker's opening and the provisional 18 to 24 in floor gap", (): void => {
  assert.deepEqual(
    [
      ...archetypeModelSweep([
        {
          name: "saloon door opening",
          measure: (seed: number): readonly number[] => [requireArchetypeFixture(createSaloonDoorArchetype({}, seed)).affordance("passage").width ?? NaN],
          models: [[30 * INCH], [32 * INCH], [36 * INCH]],
          source: "Swinging Cafe Doors",
        },
      ]),
      ...archetypeBandSweep([
        {
          name: "saloon door floor gap",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createSaloonDoorArchetype({}, seed)), "y").low,
          minimum: 18 * INCH,
          maximum: 24 * INCH,
          source: "unbranded installation sheet",
        },
      ]),
    ],
    [],
  );
});

test("hangs each 40 in, 3/4 in leaf at half the opening on a 125 degree hinge each way", (): void => {
  const doors = requireArchetypeFixture(createSaloonDoorArchetype({}, 4));
  near(archetypeExtent(doors, "x", ["leaf-left"]).size, (doors.affordance("passage").width ?? NaN) / 2);
  near(archetypeExtent(doors, "y", ["leaf-left"]).size, 40 * INCH);
  near(archetypeExtent(doors, "z", ["leaf-left"]).size, THICK);
  for (const id of ["leftLeaf", "rightLeaf"] satisfies ("leftLeaf" | "rightLeaf")[]) {
    assert.equal(doors.affordance(id).travel, 125, id);
    assert.equal(doors.affordance(id).reverse, 125, id);
  }
});

test("swings each leaf a quarter turn out by its width from the mid-thickness axis, and back as far less its thickness", (): void => {
  const doors = requireArchetypeFixture(createSaloonDoorArchetype({}, 4));
  const opening: number = doors.affordance("passage").width ?? NaN;
  const open = requireArchetypeFixture(doors.articulate({ leftLeaf: 90, rightLeaf: 90 }));
  const back = requireArchetypeFixture(doors.articulate({ leftLeaf: -90, rightLeaf: -90 }));
  for (const part of ["leaf-left", "leaf-right"]) {
    near(archetypeExtent(open, "z", [part]).high, opening / 2 + THICK / 2);
    near(-archetypeExtent(back, "z", [part]).low, opening / 2 - THICK / 2);
  }
  assert.ok(open.affordance("leftPush").frame.translation.z > opening / 8);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
