import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createJumpRopeHandleArchetype } from "./createJumpRopeHandleArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createJumpRopeHandleArchetype", (): void => {
  test("builds each Rogue handle at its read length and 7/8 in grip, centred on the origin along Z", (): void => {
    for (const [handle, inches] of [["SR-1S", 5.25], ["SR-1", 6.75], ["SR-1L", 7.5]] satisfies ["SR-1S" | "SR-1" | "SR-1L", number][]) {
      const barrel = requireArchetypeFixture(createJumpRopeHandleArchetype({ handle }, 1));
      near(archetypeExtent(barrel, "z").size, inches * INCH, `${handle} length`);
      near(archetypeExtent(barrel, "z").low + archetypeExtent(barrel, "z").high, 0, `${handle} centred`);
      near(archetypeExtent(barrel, "x").size, 0.875 * INCH, `${handle} grip`);
      assert.equal(barrel.name, `skipping rope handle ${handle}`);
    }
  });

  test("weighs a handle at a quarter of the whole rope's band ends, half its middle", (): void => {
    // The rope's provisional mass band runs 0.1 to 0.3 kg; each of its two handles takes half of 0.2 kg.
    near(requireArchetypeFixture(createJumpRopeHandleArchetype({}, 2)).body.mass, 0.1, "mass");
  });

  test("grips the barrel at its middle and takes the cord at its +Z tip", (): void => {
    const barrel = requireArchetypeFixture(createJumpRopeHandleArchetype({ handle: "SR-1" }, 3));
    assert.deepEqual(barrel.affordance("grip").frame.translation, { x: 0, y: 0, z: 0 });
    assert.equal(barrel.affordance("grip").length, 6.75 * INCH);
    assert.deepEqual(barrel.affordance("cordSocket").frame.translation, { x: 0, y: 0, z: (6.75 * INCH) / 2 });
  });
});
