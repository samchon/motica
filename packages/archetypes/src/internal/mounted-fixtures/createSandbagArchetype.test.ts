import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeSandbag } from "../../architecture/AutoMovieArchetypeSandbag";
import { createSandbagArchetype } from "./createSandbagArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("lays the bag on the ground and puts a carrying handle across each end's top", (): void => {
  for (const seed of [1, 2]) {
    const bag = requireArchetypeFixture(createSandbagArchetype({}, seed));
    const { length, height, width } = bag.dimensions;
    assert.ok(length !== undefined && height !== undefined && width !== undefined);
    for (const [id, sign] of [
      ["leftEnd", 1],
      ["rightEnd", -1],
    ] satisfies [AutoMovieArchetypeSandbag.Affordance, number][]) {
      const handle = bag.affordance(id);
      assert.deepEqual(handle.frame.translation, { x: (sign * length) / 2, y: height, z: width / 2 });
      assert.equal(handle.length, width);
      assert.equal(handle.grip, "power");
    }
    assert.equal(bag.affordance("top").frame.translation.y, height);
  }
});
