import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareSmokingPropDraw } from "./prepareSmokingPropDraw";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("prepareSmokingPropDraw", (): void => {
  test("takes a lighter whole from BIC's J26 or J25", (): void => {
    assert.deepEqual(requireArchetypeFixture(prepareSmokingPropDraw("lighter", { model: "J26" }, 3)).d, {
      length: 0.082,
      diameter: 0.015,
      width: 0.025,
      mass: 0.024667,
    });
    assert.deepEqual(requireArchetypeFixture(prepareSmokingPropDraw("lighter", { model: "J25" })).d, {
      length: 0.062,
      diameter: 0.011,
      width: 0.022,
      mass: 0.013,
    });
  });

  test("names a catalogue lighter by its kind and model, a cigarette by its kind", (): void => {
    const lighter = requireArchetypeFixture(prepareSmokingPropDraw("lighter", { model: "J25" })).builder;
    lighter.box("body", { x: 0.022, y: 0.062, z: 0.011 }, { x: 0, y: 0.031, z: 0 });
    assert.equal(lighter.build(0.013).name, "lighter J25");
    const cigarette = requireArchetypeFixture(prepareSmokingPropDraw("cigarette", {})).builder;
    cigarette.box("body", { x: 0.008, y: 0.008, z: 0.08 }, { x: 0, y: 0.004, z: 0 });
    assert.equal(cigarette.build(0.0009).name, "cigarette");
  });

  test("draws a cigarette 70 to 100 mm long, 7.9 mm across, and refuses one 120 mm long", (): void => {
    for (let seed: number = 0; seed < 10; seed++) {
      const { d } = requireArchetypeFixture(prepareSmokingPropDraw("cigarette", {}, seed));
      const length: number = d.length ?? Number.NaN;
      assert.ok(length >= 0.07 - 1e-12 && length <= 0.1 + 1e-12);
      assert.equal(d.diameter, 0.0079);
    }
    assertArchetypeRefused(prepareSmokingPropDraw("cigarette", { length: 0.12 }, 1), { axis: "length" });
  });
});
