import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createFoodPortionArchetype } from "./createFoodPortionArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createFoodPortionArchetype", (): void => {
  test("rests each portion on its base and picks it from the top face's centre", (): void => {
    for (const kind of ["steak", "piece", "morsel"] satisfies ("steak" | "piece" | "morsel")[]) {
      const portion = requireArchetypeFixture(createFoodPortionArchetype({ kind }));
      const y = archetypeExtent(portion, "y");
      assert.ok(Math.abs(y.low) <= 1e-12);
      assert.equal(portion.affordance("base").frame.translation.y, 0);
      for (const id of ["top", "pick"] satisfies ("top" | "pick")[])
        assert.ok(Math.abs(portion.affordance(id).frame.translation.y - y.high) <= 1e-12, `${kind} ${id}`);
      const top = portion.affordance("top");
      assert.ok(Math.abs((top.width ?? 0) - archetypeExtent(portion, "x").size) <= 1e-12);
      assert.ok(Math.abs((top.depth ?? 0) - archetypeExtent(portion, "z").size) <= 1e-12);
      assert.equal(portion.id, kind);
    }
  });

  test("cuts a 120 by 80 mm steak 20 mm thick", (): void => {
    const steak = requireArchetypeFixture(createFoodPortionArchetype({ kind: "steak" }));
    assert.ok(Math.abs(archetypeExtent(steak, "x").size - 0.12) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(steak, "z").size - 0.08) <= 1e-12);
    assert.ok(Math.abs(archetypeExtent(steak, "y").size - 0.02) <= 1e-12);
  });
});
