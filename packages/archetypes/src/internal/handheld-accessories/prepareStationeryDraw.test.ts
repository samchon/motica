import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareStationeryDraw } from "./prepareStationeryDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("prepareStationeryDraw", (): void => {
  test("takes a clipboard whole from Esselte's read model", (): void => {
    assert.deepEqual(requireArchetypeFixture(prepareStationeryDraw("clipboard", { model: "604037" }, 2)).d, {
      width: 0.232,
      length: 0.349,
      thickness: 0.003,
      mass: 0.19,
    });
  });

  test("draws a sheet between A4 and US Letter and refuses a 0.3 m wide one", (): void => {
    for (let seed: number = 0; seed < 10; seed++) {
      const { d } = requireArchetypeFixture(prepareStationeryDraw("paper", {}, seed));
      const width: number = d.width ?? Number.NaN;
      const length: number = d.length ?? Number.NaN;
      assert.ok(width >= 0.21 - 1e-12 && width <= 0.216 + 1e-12, `width ${width}`);
      assert.ok(length >= 0.279 - 1e-12 && length <= 0.297 + 1e-12, `length ${length}`);
    }
    assertArchetypeRefused(prepareStationeryDraw("paper", { width: 0.3 }, 1), { axis: "width" });
  });

  test("names each kind for display", (): void => {
    for (const [kind, name] of [
      ["paper", "sheet of paper"],
      ["map", "folded map"],
      ["pen", "pen"],
    ] satisfies ["paper" | "map" | "pen", string][]) {
      const { builder } = requireArchetypeFixture(prepareStationeryDraw(kind, {}, 0));
      builder.box("body", { x: 0.1, y: 0.01, z: 0.1 }, { x: 0, y: 0.005, z: 0 });
      assert.equal(builder.build(0.01).name, name);
    }
  });
});
