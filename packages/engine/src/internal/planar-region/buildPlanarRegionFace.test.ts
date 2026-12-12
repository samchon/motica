import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieProfilePoint } from "@automovie/interface";

import { buildPlanarRegionFace } from "./buildPlanarRegionFace";

describe("buildPlanarRegionFace", () => {
  test("builds a winding-free face with upward normals, metric UVs and an open boundary", () => {
    const outer = [p(-2, -1), p(2, -1), p(2, 1), p(-2, 1)];
    const hole = [p(-0.5, -0.25), p(0.5, -0.25), p(0.5, 0.25), p(-0.5, 0.25)];
    const built = buildPlanarRegionFace({ outer, holes: [hole] });
    assert.ok(built.success);
    const face = built.value;
    const x: number[] = face.positions;
    assert.equal(x.length, 24);
    assert.deepEqual(face.normals, Array.from({ length: 24 }, (_, i: number) => (i % 3 === 2 ? 1 : 0)));
    assert.deepEqual(face.uvs, Array.from({ length: 16 }, (_, i: number) => x[(i >> 1) * 3 + (i % 2)]));
    const indices: number[] = face.indices!;
    assert.equal(indices.length, 24);
    for (let t: number = 0; t < indices.length; t += 3) {
      const [a, b, c] = [3 * indices[t]!, 3 * indices[t + 1]!, 3 * indices[t + 2]!];
      assert.ok((x[b]! - x[a]!) * (x[c + 1]! - x[a + 1]!) - (x[b + 1]! - x[a + 1]!) * (x[c]! - x[a]!) > 0);
    }
    // A face with one hole is open along its 4 + 4 ring edges and nowhere else.
    const uses: Map<string, number> = new Map();
    for (let t: number = 0; t < indices.length; t += 3)
      for (let k: number = 0; k < 3; ++k) {
        const from: number = indices[t + k]!;
        const to: number = indices[t + ((k + 1) % 3)]!;
        const key: string = `${Math.min(from, to)}:${Math.max(from, to)}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    assert.equal([...uses.values()].filter((count: number): boolean => count === 1).length, 8);
    assert.deepEqual(buildPlanarRegionFace({ outer: [...outer].reverse(), holes: [[...hole].reverse()] }), built);
    const rejected = buildPlanarRegionFace({ outer: [p(0, 0), p(4, 4), p(4, 0), p(0, 3)] });
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]!.reason, /crosses itself/);
  });
});

function p(x: number, y: number): IAutoMovieProfilePoint {
  return { x, y };
}
