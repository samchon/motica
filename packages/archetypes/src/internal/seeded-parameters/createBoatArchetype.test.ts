import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createBoatArchetype } from "./createBoatArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

test("refuses a model another kind of boat makes, listing the kind's own hulls in catalogue order", (): void => {
  const cases: [AutoMovieArchetypeBoat.Kind, AutoMovieArchetypeBoat.Model, string[]][] = [
    ["rowboat", "prospector16", ["thamesSkiff", "whitehallSkiff", "whitehall17"]],
    ["canoe", "whitehall17", ["prospector16", "discovery169", "spiritII", "minnesotaII"]],
  ];
  for (const [kind, model, values] of cases) {
    const result = createBoatArchetype({ kind, model }, 1);
    assert.equal(result.success, false);
    assert.equal(result.errors[0]?.archetype, "boat");
    assert.equal(result.errors[0]?.path, "$input.model");
    assert.equal(result.errors[0]?.value, model);
    assert.deepEqual(result.errors[0]?.feasible, { kind: "alternatives", values });
  }
});

test("reports independent hull-owned dimensions through the public factory", (): void => {
  const result = AutoMovieArchetypeBoat.create({
    kind: "rowboat",
    model: "whitehall17",
    length: 0,
    beam: 0,
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map((error) => error.path).sort(), ["$input.beam", "$input.length"]);
});

test("builds each kind from its own named hull, and a launch from its bands whatever model the saved input names", (): void => {
  assert.equal(requireArchetypeFixture(createBoatArchetype({ kind: "rowboat", model: "whitehall17" }, 1)).provenance.models["model"], "whitehall17");
  assert.equal(requireArchetypeFixture(createBoatArchetype({ kind: "canoe", model: "spiritII" }, 1)).provenance.models["model"], "spiritII");
  assert.equal(requireArchetypeFixture(createBoatArchetype({ kind: "launch", model: "thamesSkiff" }, 1)).provenance.models["model"], undefined);
});

test("draws each rowboat and canoe as one read hull whole, in one of that hull's layups, over 200 seeds", (): void => {
  const IN: number = 0.0254;
  const LB: number = 0.45359237;
  const figures = (kind: AutoMovieArchetypeBoat.Kind, names: readonly AutoMovieArchetypeBoat.Dimension[]) => (seed: number): number[] => {
    const dimensions = requireArchetypeFixture(createBoatArchetype({ kind }, seed)).dimensions;
    return names.map((name): number => dimensions[name]!);
  };
  const canoe = (length: number, beam: number, depth: number, ends: number, masses: readonly number[]): number[][] =>
    masses.map((mass): number[] => [length * IN, beam * IN, depth * IN, ends * IN, mass * LB]);
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "rowboat",
        measure: figures("rowboat", ["length", "beam", "depth", "mass"]),
        models: [
          [168 * IN, 50 * IN, 18 * IN, 85 * LB],
          [186 * IN, 53.5 * IN, 18.5 * IN, 95 * LB],
          [203 * IN, 54 * IN, 22 * IN, 350 * LB],
        ],
        source: "the Selway-Fisher, Duckworks and Glen-L pages",
      },
      {
        name: "canoe",
        measure: figures("canoe", ["length", "beam", "depth", "endHeight", "mass"]),
        models: [
          ...canoe(192, 36, 15, 23, [64, 54, 60, 44, 47]),
          ...canoe(201, 37, 15, 23, [91]),
          ...canoe(204, 35, 14, 22, [58, 42, 36.5, 44]),
          ...canoe(222, 33.5, 13.5, 20.5, [58, 42, 36.5, 44]),
        ],
        source: "the Nova Craft, Old Town and Wenonah pages",
      },
    ]),
    [],
  );
});
