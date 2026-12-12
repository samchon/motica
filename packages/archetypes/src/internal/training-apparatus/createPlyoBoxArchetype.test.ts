import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createPlyoBoxArchetype } from "./createPlyoBoxArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createPlyoBoxArchetype", (): void => {
  test("draws a wooden box 20 to 30 in on each side, its kind wood by default", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        (["x", "y", "z"] satisfies ("x" | "y" | "z")[]).map((axis) => ({
          name: `box ${axis}`,
          minimum: 20 * INCH,
          maximum: 30 * INCH,
          source: "plyometric box sizes",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createPlyoBoxArchetype({}, s)), axis).size,
        })),
      ),
      [],
    );
  });

  test("stands centred on the floor with its top as the jumping surface", (): void => {
    const box = requireArchetypeFixture(createPlyoBoxArchetype({ kind: "wood", height: 0.6, width: 0.7, depth: 0.55 }, 1));
    near(archetypeExtent(box, "y").low, 0, "on the floor");
    near(archetypeExtent(box, "x").low + archetypeExtent(box, "x").high, 0, "centred across");
    const surface = box.affordance("surface");
    assert.deepEqual(surface.frame.translation, { x: 0, y: 0.6, z: 0 });
    assert.equal(surface.width, 0.7);
    assert.equal(surface.depth, 0.55);
  });

  test("weighs the box in its band and refuses a side outside it", (): void => {
    const mass: number = requireArchetypeFixture(createPlyoBoxArchetype({}, 2)).body.mass;
    assert(mass >= 15 && mass <= 25, `mass ${mass}`);
    assertArchetypeRefused(createPlyoBoxArchetype({ height: 0.9 }, 1));
  });
});
