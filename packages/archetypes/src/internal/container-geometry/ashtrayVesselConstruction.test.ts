import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { ashtrayVesselConstruction } from "./ashtrayVesselConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("draws one read ashtray whole: its diameter, height and weight", (): void => {
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "ashtray",
        // Nachtmann 10 cm, 3 cm, 258 g; Harris 16.8 cm, 3.5 cm, 1.7 kg.
        models: [
          [0.1, 0.03, 0.258],
          [0.168, 0.035, 1.7],
        ],
        source: "Nachtmann and Harris ashtrays",
        tolerance: 1e-12,
        measure: (seed: number): readonly number[] => {
          const ashtray = requireArchetypeFixture(ashtrayVesselConstruction({}, seed));
          return [archetypeExtent(ashtray, "x", ["wallFront"]).size, archetypeExtent(ashtray, "y").high, ashtray.body.mass];
        },
      },
    ]),
    [],
  );
});

test("lifts the ashtray in a precision grip", (): void => {
  assert.equal(requireArchetypeFixture(ashtrayVesselConstruction({}, 1)).affordance("body").grip, "precision");
});
