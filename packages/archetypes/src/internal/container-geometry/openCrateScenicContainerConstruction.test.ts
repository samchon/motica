import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { openCrateScenicContainerConstruction } from "./openCrateScenicContainerConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function figure(dimensions: Readonly<Partial<Record<string, number>>>, name: string): number {
  const value: number | undefined = dimensions[name];
  assert(value !== undefined, name);
  return value;
}

test("builds the molded crate open at its drawn size and weight", (): void => {
  for (const seed of [0, 1, 2]) {
    const crate = requireArchetypeFixture(openCrateScenicContainerConstruction({ id: "dock/crate" }, seed));
    close(archetypeExtent(crate, "x").size, figure(crate.dimensions, "width"), `width ${seed}`);
    close(archetypeExtent(crate, "z").size, figure(crate.dimensions, "depth"), `depth ${seed}`);
    close(archetypeExtent(crate, "y").high, figure(crate.dimensions, "height"), `height ${seed}`);
    close(crate.body.mass, figure(crate.dimensions, "mass"), `mass ${seed}`);
    assert.deepEqual(crate.affordances.map((affordance) => affordance.id), ["inside"]);
    assert.equal(crate.name, "molded crate");
    assert.equal(crate.id, "dock/crate");
  }
});
