import assert from "node:assert/strict";
import { test } from "vitest";
import { drawClubBuild } from "./drawClubBuild";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const INCH: number = 0.0254;
const OUNCE: number = 0.45359237 / 16;

test("takes a named model's figures over the drawn bands", (): void => {
  const { d } = requireArchetypeFixture(drawClubBuild("bat", { model: "s154" }, 5, "bat", "wood"));
  assert.ok(Math.abs((d.length ?? Number.NaN) - 35.2 * INCH) <= 1e-15);
  assert.ok(Math.abs((d.mass ?? Number.NaN) - 33.9 * OUNCE) <= 1e-15);
});

test("draws a bat's diameters inside the regulation and profile bands", (): void => {
  for (const seed of [0, 1, 2, 3]) {
    const { d } = requireArchetypeFixture(drawClubBuild("bat", {}, seed, "bat", "wood"));
    const diameter: number = d.diameter ?? Number.NaN;
    const handle: number = d.handleDiameter ?? Number.NaN;
    assert.ok(diameter >= 2.5 * INCH && diameter <= 2.61 * INCH, `${seed}`);
    assert.ok(handle >= 0.9 * INCH && handle <= 0.025, `${seed}`);
  }
});

test("draws the same figures again for the same seed", (): void => {
  assert.deepEqual(requireArchetypeFixture(drawClubBuild("baton", {}, 9, "baton", "plastic")).d, requireArchetypeFixture(drawClubBuild("baton", {}, 9, "baton", "plastic")).d);
});
