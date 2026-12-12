import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createGateArchetype } from "./createGateArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;

test("draws every Boon Edam lane width", (): void => {
  assert.deepEqual(
    archetypeModelSweep([
      {
        name: "turnstile passage",
        measure: (seed: number): readonly number[] => [
          requireArchetypeFixture(createGateArchetype({ kind: "turnstile" }, seed)).affordance("passage").width ?? NaN,
        ],
        models: [[0.457], [0.508], [0.559]],
        source: "Boon Edam Trilock 60",
      },
      {
        name: "speed gate passage",
        measure: (seed: number): readonly number[] => {
          const gate = requireArchetypeFixture(createGateArchetype({ kind: "speedGate" }, seed));
          return [archetypeExtent(gate, "x", ["cabinet-left"]).low - archetypeExtent(gate, "x", ["cabinet-right"]).high];
        },
        models: [[0.615], [0.915]],
        source: "Boon Edam Speedlane Swing",
      },
    ]),
    [],
  );
});

test("stands a Trilock's 965 mm cabinet beside its centred lane with its 416 mm arm at 838 mm", (): void => {
  for (const seed of [0, 11]) {
    const turnstile = requireArchetypeFixture(createGateArchetype({ kind: "turnstile" }, seed));
    const face: number = archetypeExtent(turnstile, "x", ["cabinet-right"]).high;
    near(-face, (turnstile.affordance("passage").width ?? NaN) / 2);
    near(archetypeExtent(turnstile, "y").high, 0.965);
    const arm = archetypeExtent(turnstile, "y", ["arm"]);
    near((arm.low + arm.high) / 2, 0.838);
    near(archetypeExtent(turnstile, "x", ["arm"]).high - face, 0.416);
  }
});

test("stands a Speedlane's 1035 mm cabinets with wings from 200 to 940 mm meeting mid-lane", (): void => {
  for (const seed of [0, 11]) {
    const gate = requireArchetypeFixture(createGateArchetype({ kind: "speedGate" }, seed));
    near(archetypeExtent(gate, "y").high, 1.035);
    const wings = archetypeExtent(gate, "y", ["wing-left", "wing-right"]);
    near(wings.high, 0.94);
    near(wings.low, 0.2);
    near(archetypeExtent(gate, "x", ["wing-left"]).low, archetypeExtent(gate, "x", ["wing-right"]).high);
  }
});

test("gives each gate a cabinet-high passage and a top over its -X cabinet", (): void => {
  for (const seed of [0, 11])
    for (const [kind, cabinet] of [
      ["turnstile", 0.965],
      ["speedGate", 1.035],
    ] satisfies ["turnstile" | "speedGate", number][]) {
      const gate = requireArchetypeFixture(createGateArchetype({ kind }, seed));
      near(gate.affordance("passage").height ?? NaN, cabinet);
      const top = archetypeExtent(gate, "x", ["cabinet-right"]);
      near(gate.affordance("top").frame.translation.x, (top.low + top.high) / 2);
    }
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}
