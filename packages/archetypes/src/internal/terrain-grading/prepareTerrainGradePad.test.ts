import assert from "node:assert/strict";
import { assertArchetypeRefusalReason } from "../test/archetypes/assertArchetypeRefusalReason";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type { IAutoMovieEnvironmentModule, IAutoMovieTerrainRecipe, IAutoMovieTransform } from "@automovie/interface";

import { prepareTerrainGradePad } from "./prepareTerrainGradePad";

function frame(x: number, y: number, z: number, rotation: IAutoMovieTransform["rotation"] = { x: 0, y: 0, z: 0, w: 1 }): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation, scale: { x: 1, y: 1, z: 1 } };
}

/** A 20 by 20 m parcel from (10, 1, 10), with a named stage anchor 3 m up at (15, 15). */
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "terrain",
  seed: 1,
  frame: frame(10, 1, 10),
  anchor: (id: string) => {
    if (id === "stage") return { success: true, value: frame(15, 4, 15) };
    if (id === "tilted") return { success: true, value: frame(15, 4, 15, { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) };
    throw new Error(`No anchor ${id}`);
  },
};
const SIZE: IAutoMovieTerrainRecipe.ISize = { width: 20, depth: 20 };
const SQUARE: IAutoMovieTerrainRecipe.IXzPoint[] = [
  { x: 0, z: 0 },
  { x: 2, z: 0 },
  { x: 2, z: 2 },
  { x: 0, z: 2 },
];

test("places a local ring on the parcel at the parcel's level plus a local height", (): void => {
  const pad = requireArchetypeFixture(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "yard", { outline: SQUARE, height: 0.5 }));
  assert.equal(pad.id, "terrain/pads/yard");
  assert.deepEqual(pad.outline, [
    { x: 10, y: 10 },
    { x: 12, y: 10 },
    { x: 12, y: 12 },
    { x: 10, y: 12 },
  ]);
  assert.equal(pad.height, 1.5);
  assert.equal(pad.shoulder, 1);
  assert.equal(pad.cut, false);
});

test("places a ring about a named frame at that frame's height, or at an anchored height", (): void => {
  const at = requireArchetypeFixture(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "stage", { outline: SQUARE, at: "stage", shoulder: 2, cut: true }));
  assert.deepEqual(at.outline[0], { x: 15, y: 15 });
  assert.equal(at.height, 4);
  assert.deepEqual([at.shoulder, at.cut], [2, true]);
  assert.equal(requireArchetypeFixture(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "raised", { outline: SQUARE, height: { type: "local", height: 2 } })).height, 3);
  assert.equal(requireArchetypeFixture(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "matched", { outline: SQUARE, height: { type: "anchor", anchor: "stage" } })).height, 4);
});

test("refuses a tilted frame, a ring off the parcel and a shoulder that is not positive", (): void => {
  assertArchetypeRefusalReason(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "tilt", { outline: SQUARE, at: "tilted" }), /requires an upright pad frame/);
  assertArchetypeRefusalReason(prepareTerrainGradePad(CONTEXT, SIZE, "pads", "far", { outline: SQUARE.map(({ x, z }: IAutoMovieTerrainRecipe.IXzPoint): IAutoMovieTerrainRecipe.IXzPoint => ({ x: x + 19, z })) }),
    /"terrain\/pads\/far" is outside its parcel/,
  );
  assertArchetypeRefusalReason(prepareTerrainGradePad(CONTEXT, SIZE, "water", "pond", { outline: SQUARE, shoulder: 0 }), /"terrain\/water\/pond" requires a height and positive shoulder/);
});
