import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieTerrainRecipe, IAutoMovieTransform } from "@automovie/interface";

import { prepareTerrainGrades } from "./prepareTerrainGrades";

const IDENTITY: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "terrain",
  seed: 1,
  frame: IDENTITY,
  anchor: (id: string) => {
    throw new Error(`No anchor ${id}`);
  },
};
const FLAT = (): number => 0;

function square(x: number, z: number, side: number): IAutoMovieTerrainRecipe.IXzPoint[] {
  return [
    { x, z },
    { x: x + side, z },
    { x: x + side, z: z + side },
    { x, z: z + side },
  ];
}

/** A 2 m high yard with a 2 m shoulder in a 40 m parcel. */
const RECIPE: IAutoMovieTerrainRecipe = { size: { width: 40, depth: 40 }, pads: { yard: { outline: square(10, 10, 4), height: 2, shoulder: 2, cut: true } } };

test("holds a pad's level over its apron, blends across its shoulder and leaves the ground beyond", (): void => {
  const grades = requireArchetypeFixture(prepareTerrainGrades(CONTEXT, RECIPE, FLAT));
  assert.equal(grades.height({ x: 12, z: 12 }), 2);
  // The apron is half the shoulder: 1 m outside the ring is still level.
  assert.equal(grades.height({ x: 9, z: 12 }), 2);
  // Midway across the other half, the smoothstep weighs the pad by a half.
  assert.ok(Math.abs(grades.height({ x: 8.5, z: 12 }) - 1) <= 1e-12);
  assert.equal(grades.height({ x: 30, z: 30 }), 0);
});

test("reports its narrowest feature, its one common level and the cut footprints", (): void => {
  const grades = requireArchetypeFixture(prepareTerrainGrades(CONTEXT, RECIPE, FLAT));
  assert.equal(grades.featureSize, 1);
  assert.equal(grades.commonLevel, 2);
  assert.deepEqual(grades.cuts, [
    [
      { x: 10, y: 0, z: 10 },
      { x: 14, y: 0, z: 10 },
      { x: 14, y: 0, z: 14 },
      { x: 10, y: 0, z: 14 },
    ],
  ]);
  const empty = requireArchetypeFixture(prepareTerrainGrades(CONTEXT, { size: { width: 40, depth: 40 } }, FLAT));
  assert.equal(empty.featureSize, Infinity);
  assert.equal(empty.commonLevel, undefined);
});

test("names the pad, path or hole that protects a trunk's circle", (): void => {
  const grades = requireArchetypeFixture(prepareTerrainGrades(
    CONTEXT,
    { ...RECIPE, paths: { lane: { points: [{ x: 30, z: 2 }, { x: 30, z: 38 }], width: 2 } }, holes: [square(2, 30, 4)] },
    FLAT,
  ));
  assert.equal(grades.protectedArea({ x: 15, y: 12 }, 1), "terrain/pads/yard");
  assert.equal(grades.protectedArea({ x: 32, y: 20 }, 1.5), "terrain/paths/lane");
  assert.equal(grades.protectedArea({ x: 4, y: 29 }, 1.5), "terrain/holes/0");
  assert.equal(grades.protectedArea({ x: 20, y: 30 }, 1), null);
});

test("refuses pads at different heights that overlap or whose aprons meet", (): void => {
  assertArchetypeRefusalReason(prepareTerrainGrades(CONTEXT, { ...RECIPE, pads: { ...RECIPE.pads, deck: { outline: square(12, 12, 4), height: 3 } } }, FLAT),
    /grades "terrain\/pads\/yard" and "terrain\/pads\/deck" overlap at different heights/,
  );
  assertArchetypeRefusalReason(prepareTerrainGrades(CONTEXT, { ...RECIPE, pads: { ...RECIPE.pads, deck: { outline: square(15, 10, 4), height: 3, shoulder: 2 } } }, FLAT), /aprons "terrain\/pads\/yard" and "terrain\/pads\/deck" overlap at different heights/);
  // A one-metre edge lies opposite the interior of the four-metre edge.
  // The two one-metre aprons share a line exactly when the gap is two.
  function beside(gap: number): ReturnType<typeof prepareTerrainGrades> {
    return prepareTerrainGrades(CONTEXT, {
      ...RECIPE,
      pads: { ...RECIPE.pads, deck: { outline: square(14 + gap, 11, 1), height: 3, shoulder: 2 } },
    }, FLAT);
  }
  assertArchetypeRefusalReason(beside(2), /aprons .* overlap at different heights/);
  const separate: ReturnType<typeof beside> = beside(2.01);
  assert.ok(separate.success);
  assert.equal(separate.value.height({ x: 15, z: 11.5 }), 2);
  assert.equal(separate.value.height({ x: 15.02, z: 11.5 }), 3);
});
