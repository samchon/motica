import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieCompiledShotSource, IAutoMovieGeometrySelector, IAutoMovieTransform } from "@automovie/interface";

import { prepareSelectorPair } from "./prepareSelectorPair";

function transform(x: number): IAutoMovieTransform {
  return { translation: { x, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };
}

// One shot with two held, unrigged actors at x = 1 and x = 2.
const SHOT: IAutoMovieCompiledShotSource = {
  shot: { id: "s", duration: 2, performances: [], objectMotions: [] },
  motions: [],
  models: [{ id: "m", skeleton: null }],
  scene: {
    nodes: [
      { id: "a", model: "m", motion: null, pose: null, transform: transform(1) },
      { id: "b", model: "m", motion: null, pose: null, transform: transform(2) },
    ],
  },
} as unknown as IAutoMovieCompiledShotSource;
const SHOTS: ReadonlyMap<string, IAutoMovieCompiledShotSource> = new Map([["s", SHOT]]);

function actor(name: string): IAutoMovieGeometrySelector {
  return { kind: "actor", actor: name } as IAutoMovieGeometrySelector;
}

describe("prepareSelectorPair", (): void => {
  test("one actor at both ends reads one sample for both", (): void => {
    const read = prepareSelectorPair(actor("a"), actor("a"), null, SHOTS)(1);
    assert.ok(read.success);
    const [left, right] = read.value;
    assert.deepEqual(left, { x: 1, y: 0, z: 0 });
    assert.equal(right, left);
  });

  test("two actors of one shot read their own placements", (): void => {
    assert.deepEqual(prepareSelectorPair(actor("a"), actor("b"), null, SHOTS, "s")(0.5).value, [
      { x: 1, y: 0, z: 0 },
      { x: 2, y: 0, z: 0 },
    ]);
  });

  test("an end that cannot bind refuses only when read", (): void => {
    const read = prepareSelectorPair(actor("a"), actor("ghost"), null, SHOTS);
    const rejected = read(0);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]!.reason, /Actor "ghost" does not exist/);
    const same = prepareSelectorPair(actor("ghost"), actor("ghost"), null, SHOTS);
    const missing = same(0);
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.match(missing.errors[0]!.reason, /Actor "ghost" does not exist/);
  });
});
