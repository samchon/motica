import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createBollardArchetype } from "./createBollardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

test("draws every Reliance R-1007 pipe with its own mass", (): void => {
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "bollard pipe and mass",
        measure: (seed: number): readonly number[] => {
          const bollard = requireArchetypeFixture(createBollardArchetype({}, seed));
          return [archetypeExtent(bollard, "x").size, bollard.properties.mass];
        },
        models: [
          [4.5, 76],
          [6.625, 133],
          [8.625, 200],
          [10.75, 284],
        ].map(([inches, pounds]: number[]): number[] => [inches! * INCH, pounds! * AutoMovieArchetypeUnits.POUND]),
        source: "Reliance R-1007",
      },
    ]),
    [],
  );
});

test("stands 36 in with its post bar as tall and its top face at the top", (): void => {
  const bollard = requireArchetypeFixture(createBollardArchetype({}, 3));
  near(archetypeExtent(bollard, "y").high, 36 * INCH);
  near(bollard.affordance("post").length!, 36 * INCH);
  near(bollard.affordance("top").frame.translation.y, 36 * INCH);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
