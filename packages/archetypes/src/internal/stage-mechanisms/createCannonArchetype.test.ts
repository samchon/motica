import assert from "node:assert/strict";
import { test } from "vitest";
import { createCannonArchetype } from "./createCannonArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const POUND: number = 0.45359237;
const INCH: number = 0.0254;

function total(masses: Readonly<Record<string, number>>): number {
  return Object.values(masses).reduce((sum: number, mass: number): number => sum + mass, 0);
}

test("lays each kind's own pieces under the drawn total mass", (): void => {
  for (const [kind, part] of [
    ["fieldGun", "recoil"],
    ["navalGun", "truck-fore-left"],
    ["mortar", "bed"],
    ["swivelGun", "tiller"],
  ] satisfies ["fieldGun" | "navalGun" | "mortar" | "swivelGun", string][]) {
    const gun = requireArchetypeFixture(createCannonArchetype({ kind }, 4));
    const mass: number | undefined = gun.dimensions.mass;
    assert.ok(mass !== undefined && mass > 0, kind);
    assert.ok(gun.parts.some((candidate): boolean => candidate.id === part) || gun.affordances.some((candidate): boolean => candidate.id === part), `${kind} lays ${part}`);
    assert.ok(Math.abs(total(gun.masses) - mass) <= 1e-9 * mass, kind);
  }
});

test("takes a mortar whole from its read model, the bed's weight with the piece's", (): void => {
  const siege = requireArchetypeFixture(createCannonArchetype({ kind: "mortar", model: "siege10" }));
  assert.ok(Math.abs((siege.dimensions.mass ?? 0) - (1852 + 1830) * POUND) <= 1e-9);
  assert.ok(Math.abs((siege.dimensions.bore ?? 0) - 10 * INCH) <= 1e-12);
  const coehorn = requireArchetypeFixture(createCannonArchetype({ kind: "mortar", model: "coehorn24" }));
  assert.ok(Math.abs((coehorn.dimensions.mass ?? 0) - (164 + 132) * POUND) <= 1e-9);
  assert.equal(siege.provenance.models.model, "siege10");
});

test("draws the same gun for the same seed and refuses a dimension of another kind", (): void => {
  assert.deepEqual(requireArchetypeFixture(createCannonArchetype({ kind: "swivelGun" }, 7)).parts, requireArchetypeFixture(createCannonArchetype({ kind: "swivelGun" }, 7)).parts);
  assertArchetypeRefused(createCannonArchetype({ kind: "swivelGun", frontWheelDiameter: 0.4 }));
});
