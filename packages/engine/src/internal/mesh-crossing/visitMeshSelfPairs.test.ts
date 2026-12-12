import assert from "node:assert/strict";
import { test } from "vitest";

import type { IRayHierarchy } from "../spatial-search/IRayHierarchy";
import { buildRayHierarchy } from "../spatial-search/buildRayHierarchy";
import { visitMeshSelfPairs } from "./visitMeshSelfPairs";

/**
 * @evidence contracts/development/common.md#meaningful-documentation A wide contact margin must not turn a stack of parallel sheets into a quadratic search.
 * @evidence contracts/development/testing.md#behavioral-verification Visit the hierarchy with uniform winding and again after reversing half of the triangles.
 * @evidence contracts/development/testing.md#independent-expectations A leaf holds at most four triangles, so each triangle has at most three neighbours inside its leaf. Reversing half of the layers makes every pair across the middle a facing candidate.
 */
test("disjoint sheets with like normals stay within leaf work", (): void => {
  const count: number = 32;
  const positions: number[] = [];
  const normals: Float64Array = new Float64Array(3 * count);
  for (let i: number = 0; i < count; ++i) {
    const z: number = i * 1e-5;
    positions.push(0, 0, z, 1, 0, z, 0, 1, z);
    normals[3 * i + 2] = 1;
  }
  const tree: IRayHierarchy = buildRayHierarchy(
    positions,
    Array.from({ length: 3 * count }, (_: unknown, i: number): number => i),
  );
  function candidates(): Set<number> {
    const pairs: Set<number> = new Set();
    visitMeshSelfPairs(tree, tree.box, 0.001, (a: number, b: number): void => {
      pairs.add(Math.min(a, b) * count + Math.max(a, b));
    }, normals);
    return pairs;
  }
  const same: Set<number> = candidates();
  assert.ok(same.size <= (count * 3) / 2, `${same.size} candidates`);
  for (let i: number = count / 2; i < count; ++i) normals[3 * i + 2] = -1;
  const opposed: Set<number> = candidates();
  for (let i: number = 0; i < count / 2; ++i)
    for (let j: number = count / 2; j < count; ++j)
      assert.ok(opposed.has(i * count + j), `${i} against ${j}`);
});
