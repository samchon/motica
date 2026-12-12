import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieTransform } from "@automovie/interface";

import { preparePositions } from "./preparePositions";

function transform(x: number): IAutoMovieTransform {
  return { translation: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

// Two held actors: "rooted" carries a pose root half a metre along x.
const SHOT: IAutoMovieCompiledShotSource = {
  shot: { id: "s", duration: 2, performances: [], objectMotions: [] },
  motions: [],
  models: [{ id: "m", skeleton: null }],
  scene: {
    nodes: [
      { id: "plain", model: "m", motion: null, pose: null, transform: transform(1) },
      { id: "rooted", model: "m", motion: null, pose: { skeleton: "rig", root: transform(0.5), joints: [] }, transform: transform(10) },
    ],
  },
} as unknown as IAutoMovieCompiledShotSource;

describe("preparePositions", (): void => {
  test("reads each actor's placed root in request order", (): void => {
    const read = preparePositions(SHOT, ["rooted", "plain"]);
    assert.deepEqual(read(1), { success: true, value: [{ x: 10.5, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }] });
  });

  test("no actors read an empty row", (): void => {
    assert.deepEqual(preparePositions(SHOT, [])(0), { success: true, value: [] });
  });

  test("a missing actor binds and refuses when read", (): void => {
    const read = preparePositions(SHOT, ["plain", "ghost"]);
    const rejected = read(0);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]!.reason, /Actor "ghost" does not exist in shot "s" in current compiled scenes\./);
  });
});
