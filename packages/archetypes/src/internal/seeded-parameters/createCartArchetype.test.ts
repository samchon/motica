import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createCartArchetype } from "./createCartArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";

/** An inch, metres, as the sources state their figures. */
const IN: number = 0.0254;

interface ICartModelRefusal {
  kind: AutoMovieArchetypeCart.Kind;
  model: AutoMovieArchetypeCart.Model;
  values: string[];
}

interface ICartParameterRefusal {
  params: AutoMovieArchetypeCart.IParams;
  axis: string;
}

/** A cart's built figures for some dimensions, in order. */
function figures(params: AutoMovieArchetypeCart.IParams, names: readonly AutoMovieArchetypeCart.Dimension[]): (seed: number) => number[] {
  return (seed: number): number[] => {
    const dimensions = requireArchetypeFixture(createCartArchetype(params, seed)).dimensions;
    return names.map((name): number => dimensions[name]!);
  };
}

describe("createCartArchetype", (): void => {
  test("refuses a model another kind of cart makes, listing the kind's own", (): void => {
    for (const { kind, model, values } of [
      { kind: "cart", model: "brewster", values: ["multiUse", "dennettGig"] },
      { kind: "rickshaw", model: "carter120", values: ["edo89210382", "edo90360001", "powerhouse245268"] },
      { kind: "chariot", model: "peters", values: ["carter120", "carter121", "carter122", "carter161", "carter332", "carter333"] },
      { kind: "carriage", model: "dennettGig", values: ["brewster", "minerStevens", "peters"] },
    ] satisfies ICartModelRefusal[]) {
      const result = createCartArchetype({ kind, model }, 1);
      assert.equal(result.success, false);
      assert.equal(result.errors[0]?.archetype, "cart");
      assert.equal(result.errors[0]?.path, "$input.model");
      assert.equal(result.errors[0]?.value, model);
      assert.deepEqual(result.errors[0]?.feasible, { kind: "alternatives", values });
    }
  });

  test("builds each modelled kind from its own model", (): void => {
    for (const { kind, model } of [
      { kind: "cart", model: "dennettGig" },
      { kind: "rickshaw", model: "edo90360001" },
      { kind: "chariot", model: "carter161" },
      { kind: "carriage", model: "minerStevens" },
    ] satisfies AutoMovieArchetypeCart.IParams[])
      assert.doesNotThrow(() => requireArchetypeFixture(createCartArchetype({ kind, model }, 1)), kind);
    const chariot = requireArchetypeFixture(createCartArchetype({ kind: "chariot", model: "carter333" }));
    assert.equal(chariot.provenance.models.model, "carter333");
    assert.equal(chariot.dimensions.wheelDiameter, 0.8);
  });

  test("draws every carrier as one read model whole over 200 seeds", (): void => {
    assert.deepEqual(
      archetypeModelSweep([
        { name: "trolley castor", measure: figures({ kind: "trolley" }, ["wheelDiameter"]), models: [[0.1], [0.125]], source: "Wanzl's EL series page" },
        {
          name: "cart",
          measure: figures({ kind: "cart" }, ["wheelDiameter"]),
          models: [[43 * IN], [53 * IN]],
          source: "the multi-use cart's seller and the Carriage Foundation's Dennett gig",
        },
        {
          name: "cart shafts",
          measure: figures({ kind: "cart", model: "multiUse" }, ["shaftLength", "track"]),
          models: [
            [89.5 * IN, 57 * IN],
            [93.5 * IN, 57 * IN],
          ],
          source: "the multi-use cart's seller",
        },
        {
          name: "rickshaw",
          measure: figures({ kind: "rickshaw" }, ["length", "width"]),
          models: [
            [2.13, 1.02],
            [1.98, 1.07],
            [2.15, 0.9],
          ],
          source: "the Edo-Tokyo Museum's and the Powerhouse's records",
        },
        {
          name: "chariot",
          measure: figures({ kind: "chariot" }, ["wheelDiameter"]),
          models: [[0.93], [0.94], [0.92], [0.97], [0.84], [0.8]],
          source: "Carter's notes, Griffith Institute TAA i.3.8.17",
        },
        {
          name: "carriage",
          measure: figures({ kind: "carriage" }, ["height", "width", "length", "frontWheelDiameter", "wheelDiameter"]),
          models: [
            [78.5 * IN, 68 * IN, 145.5 * IN, 36.5 * IN, 48.25 * IN],
            [79 * IN, 69 * IN, 153 * IN, 42 * IN, 50 * IN],
            [74 * IN, 65 * IN, 139 * IN, 36 * IN, 44 * IN],
          ],
          source: "The Henry Ford's and the Carriage Foundation's records",
        },
      ]),
      [],
    );
  });

  test("fits a cart's shafts and wheels to the horse that draws it", (): void => {
    for (let seed: number = 0; seed < archetypeModelSweep.SEEDS; seed++) {
      // The gig's shafts are not read: they reach past the point of buttock, 185/172 of the withers behind the shoulder (Jensen et al. 2019), by 8 to 20 in (IVC Carriage).
      const gig = requireArchetypeFixture(createCartArchetype({ kind: "cart", model: "dennettGig" }, seed)).dimensions;
      const clearance: number = gig.shaftLength! - (185 / 172) * gig.withersHeight!;
      assert.ok(clearance >= 8 * IN - 1e-9 && clearance <= 20 * IN + 1e-9, `gig@${seed} clearance ${clearance}`);
      assert.ok(Math.abs(clearance - gig.clearance!) <= 1e-9, `gig@${seed} drawn clearance`);
      // The multi-use cart draws a 14.2 to 16.3 hh horse inside its own 1.58 to 1.80 m.
      const withers: number = requireArchetypeFixture(createCartArchetype({ kind: "cart", model: "multiUse" }, seed)).dimensions.withersHeight!;
      assert.ok(withers >= 1.58 && withers <= 67 * IN, `multi-use@${seed} horse ${withers}`);
      // A horse taller than 16.3 hh picks the gig.
      assert.ok(Math.abs(requireArchetypeFixture(createCartArchetype({ kind: "cart", withersHeight: 1.75 }, seed)).dimensions.wheelDiameter! - 53 * IN) <= 1e-9, `tall@${seed}`);
    }
  });

  test("refuses a read shaft length and a model on a trolley at their axes", (): void => {
    for (const { params, axis } of [
      { params: { kind: "cart", model: "multiUse", shaftLength: 2.3 }, axis: "shaftLength" },
      { params: { kind: "trolley", model: "brewster" }, axis: "model" },
    ] satisfies ICartParameterRefusal[]) {
      const result = createCartArchetype(params, 1);
      assert.equal(result.success, false);
      assert.deepEqual(result.errors.map((error) => error.path), [`$input.${axis}`]);
    }
  });

  test("reports an unrelated dimension beside an invalid catalogue choice", (): void => {
    const result = AutoMovieArchetypeCart.create({ kind: "trolley", model: "brewster", mass: 0 });
    assert.equal(result.success, false);
    assert.deepEqual(result.errors.map((error) => error.path).sort(), [
      "$input.mass",
      "$input.model",
    ]);
  });
});
