import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createForestAxeArchetype } from "./createForestAxeArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("builds the drawn axe whole: its length, edge, head weight and total weight", (): void => {
  for (const seed of [0, 1, 2, 3]) {
    const axe = requireArchetypeFixture(createForestAxeArchetype({}, seed));
    close(archetypeExtent(axe, "y").high, figure(axe.dimensions, "length"), `length ${seed}`);
    close(archetypeExtent(axe, "y", ["head"]).size, figure(axe.dimensions, "edge"), `edge ${seed}`);
    close(axe.masses.head ?? NaN, figure(axe.dimensions, "headMass"), `head ${seed}`);
    close(axe.body.mass, figure(axe.dimensions, "mass"), `mass ${seed}`);
  }
});

test("takes a fixed head weight as given", (): void => {
  close(requireArchetypeFixture(createForestAxeArchetype({ headMass: 0.9 }, 5)).masses.head ?? NaN, 0.9, "head");
});
