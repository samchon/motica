import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { createSledArchetype } from "./createSledArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const POUND: number = 0.45359237;
/** The two read push sleds: length, width, height, inches, and mass, pounds. */
const SLEDS = { Slice: [27.5, 22.75, 37.25, 65], "Echo Dog": [36.5, 25, 37.5, 87] } satisfies Record<string, [number, number, number, number]>;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createSledArchetype", (): void => {
  test("builds one read sled whole, never a blend of the two", (): void => {
    assert.deepEqual(
      archetypeModelSweep([
        {
          name: "sled",
          models: Object.values(SLEDS).map(([length, width, height]) => [length * INCH, width * INCH, height * INCH]),
          source: "read sleds",
          measure: (s: number): number[] => {
            const sled = requireArchetypeFixture(createSledArchetype({}, s));
            return [archetypeExtent(sled, "z", ["base"]).size, archetypeExtent(sled, "x", ["base"]).size, archetypeExtent(sled, "y").size];
          },
        },
      ]),
      [],
    );
    for (const model of ["Slice", "Echo Dog"] satisfies ("Slice" | "Echo Dog")[]) near(requireArchetypeFixture(createSledArchetype({ model }, 1)).body.mass, SLEDS[model][3] * POUND, `${model} mass`);
  });

  test("stands the poles on the base's front, the spacing apart, and pushes them a hand below their tops", (): void => {
    const sled = requireArchetypeFixture(createSledArchetype({ model: "Slice", spacing: 0.5 }, 2));
    const height: number = 37.25 * INCH;
    for (const [side, sign] of [["left", 1], ["right", -1]] satisfies ["left" | "right", number][]) {
      const pole = archetypeExtent(sled, "x", [`${side}Pole`]);
      near((pole.low + pole.high) / 2, (sign * 0.5) / 2, `${side} pole across`);
      near(archetypeExtent(sled, "y", [`${side}Pole`]).low, 0.1, `${side} pole on the base`);
      const hand = sled.affordance(side);
      near(hand.frame.translation.y, height - 0.12, `${side} handle a hand below the top`);
      assert.equal(hand.grip, "power");
    }
  });

  test("lays the deck on the base, from the origin back along +Z", (): void => {
    const sled = requireArchetypeFixture(createSledArchetype({ model: "Echo Dog" }, 3));
    near(archetypeExtent(sled, "y").low, 0, "on the floor");
    near(archetypeExtent(sled, "z", ["base"]).low, 0, "base from the origin");
    const deck = sled.affordance("deck");
    assert.deepEqual(deck.frame.translation, { x: 0, y: 0.1, z: (36.5 * INCH) / 2 });
    assert.equal(deck.width, 25 * INCH);
    assert.equal(sled.name, "push sled Echo Dog");
  });
});
