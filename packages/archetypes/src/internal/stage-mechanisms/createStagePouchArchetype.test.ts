import type { IAutoMovieResult } from "@automovie/interface";

import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";

import { createStagePouchArchetype } from "./createStagePouchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function slots(pouch: Extract<ReturnType<typeof createStagePouchArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"]): number {
  return pouch.affordances.filter((affordance): boolean => affordance.id.startsWith("slot")).length;
}

test("fills the cartridge box's twenty places unless fewer slots are asked", (): void => {
  assert.equal(slots(requireArchetypeFixture(createStagePouchArchetype())), 20);
  assert.equal(slots(requireArchetypeFixture(createStagePouchArchetype({ slots: 7 }))), 7);
  assert.equal(slots(requireArchetypeFixture(createStagePouchArchetype({ slots: 1 }))), 1);
});

test("refuses a slot count outside one to twenty, or not whole", (): void => {
  for (const count of [0, 21, 2.5])
    assertArchetypeRefused(createStagePouchArchetype({ slots: count }), { axis: "slots", value: count });
});

test("turns the strap and belt loops toward the wearer at the box's back", (): void => {
  const pouch = requireArchetypeFixture(createStagePouchArchetype({}, 3));
  for (const id of ["strap", "belt"] satisfies ("strap" | "belt")[]) {
    const loop = pouch.affordance(id);
    assert.ok(vclose(AutoMovieEngineQuaternion.rotateVector(loop.frame.rotation, { x: 0, y: 1, z: 0 }), { x: -1, y: 0, z: 0 }, 1e-12), id);
    assert.equal(loop.frame.translation.x, 0);
  }
});
