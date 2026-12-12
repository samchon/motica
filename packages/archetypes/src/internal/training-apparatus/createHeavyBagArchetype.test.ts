import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createHeavyBagArchetype } from "./createHeavyBagArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
/** Everlast 100 lb hanging bags, from the Powerlock's 46 by 13 in to the Powershot's 59 by 14.5 in. */
const EVERLAST = { height: [46 * INCH, 59 * INCH], diameter: [13 * INCH, 14.5 * INCH], mass: 100 * 0.45359237 } satisfies Record<string, number | [number, number]>;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createHeavyBagArchetype", (): void => {
  test("draws the bag's height and diameter across the Everlast listings at 100 lb", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "bag height", minimum: EVERLAST.height[0], maximum: EVERLAST.height[1], source: "Everlast", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createHeavyBagArchetype({}, s)), "y").size },
        { name: "bag diameter", minimum: EVERLAST.diameter[0], maximum: EVERLAST.diameter[1], source: "Everlast", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createHeavyBagArchetype({}, s)), "x").size },
      ]),
      [],
    );
    near(requireArchetypeFixture(createHeavyBagArchetype({}, 1)).body.mass, EVERLAST.mass, "mass");
  });

  test("hangs the bag from its hook at the origin", (): void => {
    const bag = requireArchetypeFixture(createHeavyBagArchetype({ height: 1.3, diameter: 0.35 }, 2));
    near(archetypeExtent(bag, "y").high, 0, "top at the hook");
    near(archetypeExtent(bag, "y").low, -1.3, "bottom a bag's height below");
    assert.deepEqual(bag.affordance("hook").frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("offers the striking target on the bag's front at half its height", (): void => {
    const bag = requireArchetypeFixture(createHeavyBagArchetype({ height: 1.3, diameter: 0.35 }, 3));
    const target = bag.affordance("target");
    near(target.frame.translation.y, -0.65, "half way down");
    near(target.frame.translation.z, archetypeExtent(bag, "z").high, "on the front face");
    assert.equal(target.width, 0.35);
    assert.equal(target.depth, 1.3);
  });
});
