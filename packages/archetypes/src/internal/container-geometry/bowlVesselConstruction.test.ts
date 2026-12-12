import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { bowlVesselConstruction } from "./bowlVesselConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("draws one read bowl whole: its diameter, height and weight", (): void => {
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "bowl",
        // IKEA 365+ 16 cm; Sunny Day 18 and cereal bowls.
        models: [
          [0.16, 0.07, 0.44],
          [0.166, 0.079, 0.477],
          [0.122, 0.08, 0.3],
        ],
        source: "IKEA 365+ and Sunny Day bowls",
        tolerance: 1e-12,
        measure: (seed: number): readonly number[] => {
          const bowl = requireArchetypeFixture(bowlVesselConstruction({}, seed));
          return [archetypeExtent(bowl, "x", ["wallFront"]).size, archetypeExtent(bowl, "y").high, bowl.body.mass];
        },
      },
    ]),
    [],
  );
});

test("lifts the bowl with both hands", (): void => {
  assert.equal(requireArchetypeFixture(bowlVesselConstruction({ model: "sunnyDay18" }, 1)).affordance("body").grip, "two-hand");
});
