import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createLighterArchetype } from "./createLighterArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createLighterArchetype", (): void => {
  test("stands BIC's lighter to its read height with the wheel on top of the body", (): void => {
    for (const [model, height, width] of [
      ["J26", 0.082, 0.025],
      ["J25", 0.062, 0.022],
    ] satisfies ["J26" | "J25", number, number][]) {
      const lighter = requireArchetypeFixture(createLighterArchetype({ model }));
      const y = archetypeExtent(lighter, "y");
      assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - height) <= 1e-12, `${model} height`);
      assert.ok(Math.abs(archetypeExtent(lighter, "x", ["body"]).size - width) <= 1e-12);
      const body = archetypeExtent(lighter, "y", ["body"]);
      const wheel = archetypeExtent(lighter, "y", ["wheel"]);
      assert.ok(Math.abs(wheel.low - body.high) <= 1e-12, "the wheel sits on the body");
      assert.ok(Math.abs(lighter.affordance("valve").frame.translation.y - body.high) <= 1e-12);
      assert.ok(lighter.affordance("flame").frame.translation.y > y.high, "the flame burns above the lighter");
    }
  });

  test("grips the body over its height and thumbs the wheel a quarter turn", (): void => {
    const lighter = requireArchetypeFixture(createLighterArchetype({ model: "J26" }));
    const body = archetypeExtent(lighter, "y", ["body"]);
    const grip = lighter.affordance("grip");
    assert.ok(Math.abs((grip.length ?? 0) - body.size) <= 1e-12);
    assert.ok(Math.abs(grip.frame.translation.y - body.size / 2) <= 1e-12);
    assert.equal(grip.aperture, 0.015);
    assert.equal(lighter.affordance("wheel").travel, 90);
  });
});
