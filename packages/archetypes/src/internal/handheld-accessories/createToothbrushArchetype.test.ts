import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createToothbrushArchetype } from "./createToothbrushArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createToothbrushArchetype", (): void => {
  test("ends the handle in a 28 mm head as wide as the handle, its bristle face on top", (): void => {
    for (const seed of [0, 1, 2]) {
      const brush = requireArchetypeFixture(createToothbrushArchetype({}, seed));
      const head = archetypeExtent(brush, "z", ["head"]);
      assert.ok(Math.abs(head.size - 0.028) <= 1e-12);
      assert.ok(Math.abs(head.high - archetypeExtent(brush, "z").high) <= 1e-12, "the head ends the brush");
      assert.ok(Math.abs(archetypeExtent(brush, "x", ["head"]).size - archetypeExtent(brush, "x", ["handle"]).size) <= 1e-12);
      assert.ok(Math.abs(brush.affordance("face").frame.translation.y - archetypeExtent(brush, "y", ["head"]).high) <= 1e-12);
    }
  });
});
