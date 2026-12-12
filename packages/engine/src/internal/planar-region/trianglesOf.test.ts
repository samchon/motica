import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { canonicalRegion } from "./canonicalRegion";
import { trianglesOf } from "./trianglesOf";

const p = (x: number, y: number) => ({ x, y });

/** Twice the signed area of each triangle, by its indices into the points. */
function areas(points: readonly { x: number; y: number }[], triangles: readonly number[]): number[] {
  const out: number[] = [];
  for (let k: number = 0; k < triangles.length; k += 3) {
    const [a, b, c] = [points[triangles[k]!]!, points[triangles[k + 1]!]!, points[triangles[k + 2]!]!];
    out.push((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  }
  return out;
}

describe("trianglesOf", () => {
  test("cuts a simple n-gon into n - 2 counter-clockwise triangles covering its area", () => {
    const admitted = canonicalRegion([p(0, 0), p(4, 0), p(4, 1), p(1, 1), p(1, 3), p(0, 3)], [], "ell");
    assert.ok(admitted.success);
    const region = admitted.value;
    const triangles = trianglesOf(region.points, region.rings);
    const twice = areas(region.points, triangles);
    assert.equal(twice.length, 4);
    assert.ok(twice.every((a: number): boolean => a > 0));
    assert.equal(twice.reduce((a: number, b: number): number => a + b, 0) / 2, region.area);
  });

  test("bridges a hole so the triangles cover the ring less the hole", () => {
    const admitted = canonicalRegion([p(0, 0), p(4, 0), p(4, 4), p(0, 4)], [[p(1, 1), p(1, 3), p(3, 3), p(3, 1)]], "frame");
    assert.ok(admitted.success);
    const region = admitted.value;
    const triangles = trianglesOf(region.points, region.rings);
    const twice = areas(region.points, triangles);
    // Eight corners plus a two-corner bridge: 8 + 2 - 2 triangles.
    assert.equal(twice.length, 8);
    assert.ok(twice.every((a: number): boolean => a > 0));
    assert.equal(twice.reduce((a: number, b: number): number => a + b, 0) / 2, 12);
    assert.deepEqual([...new Set(triangles)].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7]);
  });
});
