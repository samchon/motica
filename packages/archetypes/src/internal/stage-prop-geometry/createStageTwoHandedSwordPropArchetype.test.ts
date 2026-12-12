import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageTwoHandedSwordPropArchetype } from "./createStageTwoHandedSwordPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("crosses a round bar the guard's width over the grip's top and grips with both hands", (): void => {
  for (const length of [1.16, 0.8]) {
    const sword = requireArchetypeFixture(createStageTwoHandedSwordPropArchetype(length === 1.16 ? {} : { length }));
    const guard = sword.parts.find((part): boolean => part.id === "guard");
    if (guard?.geometry.type !== "primitive" || guard.geometry.shape.type !== "capsule" || guard.transform === null) assert.fail("guard");
    assert.ok(Math.abs(guard.geometry.shape.radius - 0.024 * length) <= 1e-15);
    assert.ok(Math.abs(guard.transform.translation.y - 0.24 * length) <= 1e-15);
    assert.equal(guard.transform.translation.x, 0);
    assert.equal(sword.affordance("grip").grip, "two-hand");
  }
});
