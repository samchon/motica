import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareGroomingPropDraw } from "./prepareGroomingPropDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;

describe("prepareGroomingPropDraw", (): void => {
  test("takes a tube's width from its Alltub diameter and draws its length in that diameter's own range", (): void => {
    for (let seed: number = 0; seed < 20; seed++) {
      const { d } = requireArchetypeFixture(prepareGroomingPropDraw("tube", { model: "alltub22" }, seed));
      assert.equal(d.width, 0.022);
      const length: number = d.length ?? Number.NaN;
      assert.ok(length >= 0.075 - 1e-12 && length <= 0.125 + 1e-12, `length ${length}`);
    }
  });

  test("checks an author's tube length in the selected diameter's range", (): void => {
    assert.equal(requireArchetypeFixture(prepareGroomingPropDraw("tube", { model: "alltub25", length: 0.14 }, 1)).d.length, 0.14);
    assertArchetypeRefused(prepareGroomingPropDraw("tube", { model: "alltub22", length: 0.14 }, 1), { axis: "length" });
  });

  test("takes a razor's length and mass together from the selected model", (): void => {
    const { d } = requireArchetypeFixture(prepareGroomingPropDraw("razor", { model: "gilletteMach3" }, 5));
    assert.ok(Math.abs((d.length ?? 0) - 5.4 * INCH) <= 1e-12);
    assert.equal(d.mass, 0.035);
    assert.equal(requireArchetypeFixture(prepareGroomingPropDraw("razor", { model: "edwinJagger" }, 5)).d.length, 0.129);
  });

  test("refuses a comb outside its read width band", (): void => {
    assertArchetypeRefused(prepareGroomingPropDraw("comb", { width: 0.03 }, 2), { axis: "width" });
  });
});
