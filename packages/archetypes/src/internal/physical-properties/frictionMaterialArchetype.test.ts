import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { frictionMaterialArchetype } from "./frictionMaterialArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("reads OpenStax Table 6.1's coefficients in either order of the pair", (): void => {
  // OpenStax University Physics, Table 6.1: rubber on dry concrete 1.0 / 0.7,
  // steel on steel (dry) 0.6 / 0.3, steel on ice 0.04 / 0.02.
  for (const [a, b, statics, kinetic] of [
    ["concrete", "rubber", 1, 0.7],
    ["steel", "steel", 0.6, 0.3],
    ["ice", "steel", 0.04, 0.02],
  ] satisfies [AutoMovieArchetypeMaterial.Kind, AutoMovieArchetypeMaterial.Kind, number, number][]) {
    const row: AutoMovieArchetypeMaterial.IFriction = requireArchetypeFixture(frictionMaterialArchetype(a, b, "sample"));
    assert.equal(row.static, statics);
    assert.equal(row.kinetic, kinetic);
    assert.equal(requireArchetypeFixture(frictionMaterialArchetype(b, a, "sample")), row);
  }
});

test("refuses a pair no source measured, keyed in sorted order", (): void => {
  const refused = frictionMaterialArchetype("stone", "glass", "sample");
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  const [error] = refused.errors;
  assert.ok(error !== undefined);
  assert.equal(error.domain, "archetype");
  assert.equal(error.archetype, "sample");
  assert.equal(error.path, "$input.friction");
  assert.equal(error.value, "glass/stone");
});
