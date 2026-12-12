import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createStageWormArchetype } from "./createStageWormArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

test("builds the 72 in, 3.6 lb 6-pdr worm with 1.5 in staff and conserved part masses", (): void => {
  const worm = requireArchetypeFixture(createStageWormArchetype({ id: "battery/worm" }, 1));
  close(archetypeExtent(worm, "y").high, 72 * 0.0254, "length");
  close(archetypeExtent(worm, "x", ["staff"]).size, 1.5 * 0.0254, "staff");
  close(worm.body.mass, 3.6 * 0.45359237, "mass");
  const totalMass: number = Object.values(worm.masses).reduce((sum: number, mass: number): number => {
    assert.ok(mass > 0);
    return sum + mass;
  }, 0);
  close(totalMass, worm.body.mass, "mass conservation");
  assert.equal(worm.id, "battery/worm");
  assert.equal(worm.name, "worm");
});
