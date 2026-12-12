import assert from "node:assert/strict";
import { test } from "vitest";
import { drawBedConstruction } from "./drawBedConstruction";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

test("takes a mattress's width and length from its named European size over the drawn bands", (): void => {
  // EN 1334 / IKEA sizes: single 90 x 190 cm, double 135 x 190 cm.
  for (const [size, width, length] of [
    ["single", 0.9, 1.9],
    ["double", 1.35, 1.9],
  ] satisfies ["single" | "double", number, number][])
    for (const seed of [1, 2]) {
      const { d } = requireArchetypeFixture(drawBedConstruction("mattress", { size }, seed));
      assert.equal(d.width, width, `${size} ${seed}`);
      assert.equal(d.length, length, `${size} ${seed}`);
    }
});

test("draws the same bed for the same seed and parameters", (): void => {
  assert.deepEqual(requireArchetypeFixture(drawBedConstruction("hospital", {}, 4)).d, requireArchetypeFixture(drawBedConstruction("hospital", {}, 4)).d);
  assert.deepEqual(requireArchetypeFixture(drawBedConstruction("crib", { id: "nursery/crib" }, 4)).d, requireArchetypeFixture(drawBedConstruction("crib", {}, 4)).d);
});
