import assert from "node:assert/strict";
import { test } from "vitest";
import { createStagePracticeSwordPropArchetype } from "./createStagePracticeSwordPropArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("binds the shinai 3 mm proud of the shaft from 74% to 77% and cuts with the last 23%", (): void => {
  for (const length of [1.16, 0.9]) {
    const shinai = requireArchetypeFixture(createStagePracticeSwordPropArchetype(length === 1.16 ? {} : { length }));
    const binding = shinai.parts.find((part): boolean => part.id === "binding");
    if (binding?.geometry.type !== "primitive" || binding.geometry.shape.type !== "cylinder" || binding.transform === null) assert.fail("binding");
    assert.ok(Math.abs(binding.geometry.shape.radius - (0.021 * length + 0.003)) <= 1e-15);
    assert.ok(Math.abs(binding.transform.translation.y - 0.755 * length) <= 1e-15);
    assert.ok(Math.abs(binding.geometry.shape.height - 0.03 * length) <= 1e-15);
    const edge = shinai.affordance("edge");
    assert.ok(Math.abs((edge.length ?? Number.NaN) - 0.23 * length) <= 1e-15);
    assert.equal(shinai.affordance("grip").grip, "two-hand");
  }
});
