import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBowlingPin } from "./createBowlingPin";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const OUNCE: number = 0.028349523125;

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, ${expected} expected`);
}

describe("createBowlingPin", (): void => {
  test("stands the pin 15 in tall on its base at the origin", (): void => {
    // USBC Bowling Pin Dimensions: 15 in tall, its base 2.031 in across.
    const pin = requireArchetypeFixture(createBowlingPin({}, 1));
    near(archetypeExtent(pin, "y").low, 0, 1e-12, "on the floor");
    near(archetypeExtent(pin, "y").high, 15 * INCH, 1e-12, "height");
    const base = pin.shapes().find((shape) => shape.id === "section-1");
    assert(base !== undefined && base.kind === "hull", "the first section's hull");
    const floor: number[] = base.points.filter((p) => Math.abs(base.transform.position.y + p.y) <= 1e-12).map((p) => Math.hypot(base.transform.position.x + p.x, base.transform.position.z + p.z));
    assert.equal(floor.length, 12);
    for (const radius of floor) near(radius, (2.031 * INCH) / 2, 1e-12, "base radius");
    near(archetypeExtent(pin, "y", ["section-1"]).high, 0.75 * INCH, 1e-12, "first ring height");
  });

  test("is widest at the belly, 4.766 in across 4.5 in up, where the belly socket sits", (): void => {
    const pin = requireArchetypeFixture(createBowlingPin({}, 2));
    near(archetypeExtent(pin, "x").size, 4.766 * INCH, 1e-12, "widest");
    assert.deepEqual(pin.affordance("belly").frame.translation, { x: 0, y: 4.5 * INCH, z: 0 });
    assert.deepEqual(pin.affordance("base").frame.translation, { x: 0, y: 0, z: 0 });
  });

  test("weighs the pin within USBC's 3 lb 6 oz to 3 lb 10 oz", (): void => {
    for (let seed: number = 0; seed < 20; ++seed) {
      const mass: number = requireArchetypeFixture(createBowlingPin({}, seed)).body.mass;
      assert(mass >= 54 * OUNCE - 1e-12 && mass <= 58 * OUNCE + 1e-12, `seed ${seed} mass ${mass}`);
    }
  });
});
