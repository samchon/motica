import assert from "node:assert/strict";
import { test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { VESSEL_BANDS } from "./VESSEL_BANDS";
import { VESSEL_MODELS } from "./VESSEL_MODELS";
import { VESSEL_WALL } from "./VESSEL_WALL";
import { drawVesselConstruction } from "./drawVesselConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

function close(actual: number, expected: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual} is not ${expected}`);
}

function vessel(kind: "bowl" | "ashtray" | "saucepan" | "stockpot" | "vase", seed: number) {
  const { builder, d } = requireArchetypeFixture(drawVesselConstruction(kind, {}, seed));
  return { model: builder.build(d.mass), d };
}

const WALLS: readonly string[] = ["wallFront", "wallBack", "wallLeft", "wallRight"];

test("draws a pot or a vase from its bands, and a bowl or an ashtray whole from one read model", (): void => {
  const rows: archetypeBandSweep.IRow[] = [];
  for (const kind of ["saucepan", "stockpot", "vase"] satisfies ("saucepan" | "stockpot" | "vase")[])
    for (const dimension of ["diameter", "height", "mass"] satisfies ("diameter" | "height" | "mass")[]) {
      const band = VESSEL_BANDS[kind][dimension];
      assert(band !== undefined, `${kind} ${dimension}`);
      rows.push({ name: `${kind} ${dimension}`, minimum: band.minimum, maximum: band.maximum, source: band.source, measure: (seed: number): number => requireArchetypeFixture(drawVesselConstruction(kind, {}, seed)).d[dimension] });
    }
  assert.deepEqual(archetypeBandSweep(rows), []);
  assert.deepEqual(requireArchetypeFixture(drawVesselConstruction("bowl", {})).d, VESSEL_MODELS.bowl?.ikea365);
  assert.deepEqual(requireArchetypeFixture(drawVesselConstruction("ashtray", { model: "harris" }, 4)).d, VESSEL_MODELS.ashtray?.harris);
});

test("refuses a fixed figure that the chosen model owns", (): void => {
  assertArchetypeRefused(drawVesselConstruction("bowl", { diameter: 0.2 }), { axis: "diameter" });
});

test("walls a floor disc into a square well as wide as the diameter and as tall as the height", (): void => {
  for (const seed of [0, 1, 2]) {
    const { model, d } = vessel("vase", seed);
    close(archetypeExtent(model, "x", WALLS).size, d.diameter, `width ${seed}`);
    close(archetypeExtent(model, "z", WALLS).size, d.diameter, `depth ${seed}`);
    close(archetypeExtent(model, "y", WALLS).high, d.height, `height ${seed}`);
    close(archetypeExtent(model, "y", WALLS).low, VESSEL_WALL, `wall foot ${seed}`);
    const floor = archetypeExtent(model, "y", ["floor"]);
    close(floor.low, 0, `floor ${seed}`);
    close(floor.high, VESSEL_WALL, `floor top ${seed}`);
    close(model.body.mass, d.mass, `mass ${seed}`);
  }
});

test("rests things on the rim and inside on the largest square both the walls and the 12-sided floor hold", (): void => {
  const { model, d } = vessel("saucepan", 1);
  const rim = model.affordance("rim");
  close(rim.frame.translation.y, d.height, "rim height");
  assert.equal(rim.width, d.diameter);
  const inside = model.affordance("inside");
  close(inside.frame.translation.y, VESSEL_WALL, "floor top");
  // The square inscribed in the hull's inner circle, of radius r cos(pi / 12).
  const span: number = Math.min(d.diameter - 2 * VESSEL_WALL, d.diameter * Math.cos(Math.PI / 12) * Math.SQRT1_2);
  close(inside.width ?? NaN, span, "inside width");
  close(inside.depth ?? NaN, span, "inside depth");
  assert.equal(inside.materialPart, "floor");
});

test("makes a bowl of ceramic, an ashtray and a vase of glass, and a pot of steel", (): void => {
  for (const [kind, material] of [
    ["bowl", "ceramic"],
    ["ashtray", "glass"],
    ["vase", "glass"],
    ["saucepan", "steel"],
    ["stockpot", "steel"],
  ] satisfies ["bowl" | "ashtray" | "saucepan" | "stockpot" | "vase", string][])
    assert.equal(vessel(kind, 1).model.physicalMaterial, material, kind);
});
