import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieBicubicAtlasGeometry as Atlas } from "@automovie/interface";

import { realizeBicubicAtlas64 } from "./realizeBicubicAtlas64";

/** The unit bicubic plane patch: an affine 4 x 4 control grid over [0, 1]^2. */
const plane = (): Atlas => ({
  type: "bicubic-atlas",
  topologyDomain: "generic-plane",
  controls: Array.from({ length: 16 }, (_: unknown, i: number): { x: number; y: number; z: number } => ({ x: (i % 4) / 3, y: Math.floor(i / 4) / 3, z: 0 })),
  patches: [{ id: "plane", controlIds: Array.from({ length: 16 }, (_: unknown, i: number): number => i) }],
  tolerance: 0.001,
  maxCells: 16,
  maxVertices: 128,
});

/** The plane plus a second affine square beside it sharing its x = 1 control column. */
function pair(): Atlas {
  const recipe: Atlas = plane();
  const second: number[] = [];
  for (let row: number = 0; row < 4; ++row)
    for (let column: number = 0; column < 4; ++column) {
      if (column === 0) second.push(4 * row + 3);
      else {
        second.push(recipe.controls.length);
        recipe.controls.push({ x: 1 + column / 3, y: row / 3, z: 0 });
      }
    }
  recipe.patches.push({ id: "second", controlIds: second });
  return recipe;
}

// Ported from the legacy host test_engine_geometry_bicubic_atlas_parameters.
describe("realizeBicubicAtlas64", () => {
  test("keeps each corner's own chart parameters through shared vertices", () => {
    const realized = realizeBicubicAtlas64(pair(), { retainTriangleParameters: true });
    assert.ok(realized.success);
    const output = realized.value;
    const uv: number[] = output.triangleParameters!;
    const ix: number[] = output.mesh.indices!;
    assert.equal(output.complete, true);
    assert.equal(uv.length, ix.length * 2);
    const edge: Map<number, Set<number>> = new Map();
    for (const range of output.primitiveRanges)
      for (let t: number = range.firstTriangle; t < range.firstTriangle + range.triangleCount; ++t)
        for (let corner: number = 0; corner < 3; ++corner) {
          const at: number = 3 * t + corner;
          const index: number = ix[at]!;
          const [u, v] = [uv[2 * at]!, uv[2 * at + 1]!];
          const [x, y] = [output.mesh.positions[3 * index]!, output.mesh.positions[3 * index + 1]!];
          // An affine chart's parameter is its own position less the patch offset.
          assert.ok(
            u >= 0 && u <= 1 && v >= 0 && v <= 1 && Math.abs(x - (range.patch === "second" ? 1 : 0) - u) <= 1e-12 && Math.abs(y - v) <= 1e-12,
            `chart ${at}`,
          );
          if (Math.abs(x - 1) <= 1e-12) {
            const set: Set<number> = edge.get(index) ?? new Set();
            set.add(u);
            edge.set(index, set);
          }
        }
    assert.ok([...edge.values()].filter((s: Set<number>): boolean => s.has(0) && s.has(1)).length >= 2, "shared edge");
  });

  test("publishes no parameters without retention and the same mesh", () => {
    const kept = realizeBicubicAtlas64(pair(), { retainTriangleParameters: true });
    const plain = realizeBicubicAtlas64(pair());
    assert.ok(kept.success && plain.success);
    assert.equal(plain.value.triangleParameters, undefined);
    assert.deepEqual([plain.value.mesh.indices, plain.value.mesh.positions, plain.value.mesh.normals], [kept.value.mesh.indices, kept.value.mesh.positions, kept.value.mesh.normals]);
  });

  test("stays partial under a vertex budget, empty without patches and omits collapsed triangles", () => {
    const partial = realizeBicubicAtlas64({ ...pair(), maxVertices: 5 }, { retainTriangleParameters: true });
    assert.ok(!partial.success && partial.value !== null);
    assert.equal(partial.value.complete, false);
    assert.equal(partial.value.triangleParameters!.length, partial.value.mesh.indices!.length * 2);
    const empty = realizeBicubicAtlas64({ ...plane(), patches: [] }, { retainTriangleParameters: true });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors[0]?.path, "$input.patches");
    const flat: Atlas = plane();
    const collapsed = realizeBicubicAtlas64(
      { ...flat, controls: flat.controls.map((): { x: number; y: number; z: number } => ({ x: 0, y: 0, z: 0 })) },
      { retainTriangleParameters: true },
    );
    assert.ok(collapsed.success);
    assert.ok(collapsed.value.counts.omittedZeroAreaTriangles > 0);
    assert.equal(collapsed.value.triangleParameters!.length, 0);
  });
});
