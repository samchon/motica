import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createHandholdArchetype } from "./createHandholdArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

test("draws 49 CFR 38.29's pole diameters and HAPPICH's six straps", (): void => {
  assert.deepEqual(
    [
      ...archetypeBandSweep([
        {
          name: "pole diameter",
          measure: (seed: number): number => archetypeExtent(requireArchetypeFixture(createHandholdArchetype({ kind: "pole" }, seed)), "x").size,
          minimum: 1.25 * INCH,
          maximum: 1.5 * INCH,
          source: "49 CFR 38.29",
        },
      ]),
      ...archetypeModelSweep([
        {
          // Each loop's drop below the rail with its own clamping piece's mass.
          name: "strap length and mass",
          measure: (seed: number): readonly number[] => {
            const strap = requireArchetypeFixture(createHandholdArchetype({ kind: "strap" }, seed));
            return [
              strap.affordance("rail").frame.translation.y - strap.affordance("strap").frame.translation.y,
              strap.properties.mass,
            ];
          },
          models: [
            [0.625, 0.1],
            [0.625, 0.125],
            [0.625, 0.15],
            [0.673, 0.11],
            [0.673, 0.135],
            [0.673, 0.16],
          ],
          source: "HAPPICH straps",
        },
      ]),
    ],
    [],
  );
});

test("stands the pole and the overhead rail at the Duluth specification's 70 in", (): void => {
  const pole = requireArchetypeFixture(createHandholdArchetype({ kind: "pole" }, 3));
  near(archetypeExtent(pole, "y").high, 70 * INCH);
  near(pole.affordance("pole").length ?? NaN, 70 * INCH);
  near(requireArchetypeFixture(createHandholdArchetype({ kind: "strap" }, 3)).affordance("rail").frame.translation.y, 70 * INCH);
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
