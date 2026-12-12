import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSkiArchetype } from "./createSkiArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** LINE Blend: its listed lengths, metres; the 129, 98 and 120 mm tip, waist and tail; the stance 20 mm behind centre; 1840 g. */
const LENGTHS = { "163cm": 1.63, "169cm": 1.69, "175cm": 1.75, "180cm": 1.8 };
const WIDTH = { tip: 0.129, waist: 0.098, tail: 0.12 };
const STANCE: number = 0.02;
const MASS: number = 1.84;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createSkiArchetype", (): void => {
  test("builds each listed size at its length, centred tip to tail on Z", (): void => {
    for (const [size, length] of Object.entries(LENGTHS) as [keyof typeof LENGTHS, number][]) {
      const z = archetypeExtent(requireArchetypeFixture(createSkiArchetype({ size }, 1)), "z");
      near(z.size, length, size);
      near(z.low, -length / 2, `${size} tip`);
      assert.equal(requireArchetypeFixture(createSkiArchetype({ size }, 1)).name, `ski ${size}`);
    }
  });

  test("draws every listed size from the seed when none is authored", (): void => {
    const lengths: Set<number> = new Set();
    for (let seed: number = 0; seed < 60; ++seed) lengths.add(archetypeExtent(requireArchetypeFixture(createSkiArchetype({}, seed)), "z").size);
    assert.equal(lengths.size, 4);
  });

  test("keeps the forebody's width between the tip's and the waist's, the tail's between waist and tail", (): void => {
    const ski = requireArchetypeFixture(createSkiArchetype({ size: "175cm" }, 2));
    const fore: number = archetypeExtent(ski, "x", ["forebody"]).size;
    const aft: number = archetypeExtent(ski, "x", ["afterbody"]).size;
    assert(fore > WIDTH.waist && fore < WIDTH.tip, `${fore}`);
    assert(aft > WIDTH.waist && aft < WIDTH.tail, `${aft}`);
  });

  test("draws the thickness inside its band and lays the base on the snow", (): void => {
    for (let seed: number = 0; seed < 40; ++seed) {
      const y = archetypeExtent(requireArchetypeFixture(createSkiArchetype({}, seed)), "y");
      assert.equal(y.low, 0);
      assert(y.size >= 0.015 && y.size <= 0.03, `${y.size}`);
    }
    assertArchetypeRefused(createSkiArchetype({ thickness: 0.04 }, 1));
  });

  test("stands the boot on the top surface the maker's 20 mm behind centre", (): void => {
    const ski = requireArchetypeFixture(createSkiArchetype({ size: "169cm" }, 3));
    const stance = ski.affordance("stance");
    near(stance.frame.translation.z, STANCE, "stance");
    near(stance.frame.translation.y, archetypeExtent(ski, "y").high, "top");
    assert.equal(stance.width, WIDTH.waist);
  });

  test("runs both edges on the base at the afterbody's half width, around the stance", (): void => {
    const ski = requireArchetypeFixture(createSkiArchetype({ size: "180cm" }, 3));
    const half: number = archetypeExtent(ski, "x", ["afterbody"]).size / 2;
    const left = ski.affordance("leftEdge");
    const right = ski.affordance("rightEdge");
    assert.deepEqual(left.frame.translation, { x: half, y: 0, z: STANCE });
    assert.deepEqual(right.frame.translation, { x: -half, y: 0, z: STANCE });
    const base = ski.affordance("base");
    assert.equal(left.length, base.depth);
    assert(base.depth !== undefined && base.depth <= 1.8, "the running length lies on the ski");
  });

  test("weighs the maker's 1840 g", (): void => {
    assert.equal(requireArchetypeFixture(createSkiArchetype({}, 5)).body.mass, MASS);
  });
});
