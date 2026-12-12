import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageFencingPropArchetype } from "./createStageFencingPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("gives the sabre alone a knuckle bow and an edge over its last 80%", (): void => {
  const sabre = requireArchetypeFixture(createStageFencingPropArchetype({ kind: "sabre", length: 1 }));
  assert.ok(sabre.parts.some((part): boolean => part.id === "guardBow"));
  assert.ok(Math.abs((sabre.affordance("edge").length ?? Number.NaN) - 0.8) <= 1e-15);
  for (const kind of ["foil", "epee"] satisfies ("foil" | "epee")[]) {
    const blade = requireArchetypeFixture(createStageFencingPropArchetype({ kind }));
    assert.equal(blade.parts.some((part): boolean => part.id === "guardBow"), false, kind);
    assert.equal(blade.affordances.some((affordance): boolean => affordance.id === "edge"), false, kind);
  }
});

test("holds every fencing blade in one hand", (): void => {
  for (const kind of ["foil", "epee", "sabre"] satisfies ("foil" | "epee" | "sabre")[]) assert.equal(requireArchetypeFixture(createStageFencingPropArchetype({ kind })).affordance("grip").grip, "power", kind);
});
