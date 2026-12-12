import assert from "node:assert/strict";
import { test } from "vitest";
import { createStageHolsterArchetype } from "./createStageHolsterArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;

test("holds the pistol's socket at the chosen ride above the belt, the pouch hanging its depth below", (): void => {
  for (const [model, ride] of [["midRide", 0], ["lowRide", -1.5 * INCH], ["highRide", 1.5 * INCH]] satisfies ["midRide" | "lowRide" | "highRide", number][]) {
    const holster = requireArchetypeFixture(createStageHolsterArchetype({ model }, 1));
    const depth: number | undefined = holster.dimensions.depth;
    assert.ok(depth !== undefined);
    assert.deepEqual(holster.affordance("socket").frame.translation, { x: 0.025, y: ride, z: 0 });
    const pouch = holster.parts.find((part): boolean => part.id === "pouch");
    if (pouch?.geometry.type !== "primitive" || pouch.geometry.shape.type !== "box" || pouch.transform === null) assert.fail(model);
    assert.ok(Math.abs(pouch.transform.translation.y + pouch.geometry.shape.height / 2 - ride) <= 1e-15, model);
    assert.equal(pouch.geometry.shape.height, depth);
    assert.deepEqual(holster.affordance("belt").frame.translation, { x: 0, y: 0, z: 0 });
  }
});
