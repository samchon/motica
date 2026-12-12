import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createStageSpongeRammerArchetype } from "./createStageSpongeRammerArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

test("builds the 77 in, 4.5 lb 6-pdr sponge and rammer with 1.5 in staff and conserved part masses", (): void => {
  const rammer = requireArchetypeFixture(createStageSpongeRammerArchetype({ id: "battery/rammer" }, 1));
  close(archetypeExtent(rammer, "y").high, 77 * 0.0254, "length");
  close(archetypeExtent(rammer, "x", ["staff"]).size, 1.5 * 0.0254, "staff");
  close(rammer.body.mass, 4.5 * 0.45359237, "mass");
  const totalMass: number = Object.values(rammer.masses).reduce((sum: number, mass: number): number => {
    assert.ok(mass > 0);
    return sum + mass;
  }, 0);
  close(totalMass, rammer.body.mass, "mass conservation");
  assert.equal(rammer.id, "battery/rammer");
  assert.equal(rammer.name, "spongeRammer");
});
