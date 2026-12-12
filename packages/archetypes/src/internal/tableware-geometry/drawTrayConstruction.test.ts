import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { drawTrayConstruction } from "./drawTrayConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** The floor's and walls' 12 mm board. */
const WALL: number = 0.012;

describe("drawTrayConstruction", (): void => {
  test("builds IKEA's SMULA tray whole: 520 by 350 mm outside, 30 mm tall", (): void => {
    const { builder, d } = requireArchetypeFixture(drawTrayConstruction<never>("tray", { model: "smula" }, 4));
    assert.equal(d.width, 0.52);
    assert.equal(d.depth, 0.35);
    assert.equal(d.height, 0.03);
    const tray = builder.build(d.mass);
    for (const [axis, low, high] of [
      ["x", -0.26, 0.26],
      ["y", 0, 0.03],
      ["z", -0.175, 0.175],
    ] satisfies ["x" | "y" | "z", number, number][]) {
      const extent = archetypeExtent(tray, axis);
      assert.ok(Math.abs(extent.low - low) <= 1e-12 && Math.abs(extent.high - high) <= 1e-12, axis);
    }
  });

  test("closes four walls on the floor and opens the inside a board in from each wall", (): void => {
    for (const [kind, model] of [
      ["tray", "smorling"],
      ["basket", "risatorp42"],
    ] satisfies ["tray" | "basket", "smorling" | "risatorp42"][]) {
      const { builder, d } = requireArchetypeFixture(drawTrayConstruction<never>(kind, { model }, 1));
      const tray = builder.build(d.mass);
      const floor = archetypeExtent(tray, "y", ["floor"]);
      assert.ok(Math.abs(floor.size - WALL) <= 1e-12);
      for (const wall of ["wallFront", "wallBack", "wallLeft", "wallRight"]) {
        const y = archetypeExtent(tray, "y", [wall]);
        assert.ok(Math.abs(y.low - WALL) <= 1e-12 && Math.abs(y.high - d.height) <= 1e-12, `${wall} stands on the floor`);
      }
      const front = archetypeExtent(tray, "z", ["wallFront"]);
      const left = archetypeExtent(tray, "x", ["wallLeft"]);
      const inside = tray.affordance("inside");
      assert.ok(Math.abs(inside.frame.translation.y - floor.high) <= 1e-12, "the inside is the floor's top");
      assert.ok(Math.abs((inside.depth ?? 0) - 2 * front.low) <= 1e-12, "between the front and back walls");
      assert.ok(Math.abs((inside.width ?? 0) - 2 * left.low) <= 1e-12, "between the side walls");
    }
  });

  test("refuses a mass outside the kind's band", (): void => {
    assertArchetypeRefused(drawTrayConstruction<never>("basket", { mass: 1.5 }, 1), { axis: "mass" });
  });
});
