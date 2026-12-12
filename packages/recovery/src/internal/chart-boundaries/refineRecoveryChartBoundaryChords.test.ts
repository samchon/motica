import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartBoundaryChordsRefinement } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { refineRecoveryChartBoundaryChords } from "./refineRecoveryChartBoundaryChords";

describe("refineRecoveryChartBoundaryChords", (): void => {
  // A 4 mm square whose sides each join two corners: no edge joins two vertices of one side.
  const square: IAutoMovieRecoveryChartBoundaryChordsRefinement.IInput = {
    verticesMm: [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]],
    triangles: [[0, 1, 2], [0, 2, 3]],
    vertexKeys: ["a", "b", "c", "d"],
    sides: [[0, 1], [1, 2], [3, 2], [0, 3]],
  };
  // The bottom side bulges through e = (2, -1, 0), so the edge a-b is an interior chord of side 0.
  const bulge: IAutoMovieRecoveryChartBoundaryChordsRefinement.IInput = {
    verticesMm: [...square.verticesMm, [2, -1, 0]],
    triangles: [[0, 4, 1], ...square.triangles],
    vertexKeys: [...square.vertexKeys, "e"],
    sides: [[0, 4, 1], [1, 2], [3, 2], [0, 3]],
  };

  test("splits a chord between two vertices of one side at its midpoint in both incident triangles", (): void => {
    const refined = requireRecoveryValue(refineRecoveryChartBoundaryChords(bulge));
    assert.equal(refined.subdividedChords, 1);
    assert.equal(refined.verticesMm.length, 6);
    assert.deepEqual(refined.verticesMm[5], [2, 0, 0]);
    assert.equal(refined.vertexKeys[5], 'private-chord-midpoint:["a","b"]');
    // Each of the two triangles on a-b becomes two; the third is untouched.
    assert.equal(refined.triangles.length, 5);
    assert.ok(refined.triangles.every((t): boolean => !(t.includes(0) && t.includes(1))));
    // Splitting at a midpoint preserves the source area 2 + 16 mm^2.
    const area: number = refined.triangles.reduce((sum: number, [i, j, k]): number => {
      const [a, b, c] = [refined.verticesMm[i], refined.verticesMm[j], refined.verticesMm[k]];
      return sum + Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    }, 0);
    assert.equal(area, 18);
  });

  test("leaves a chart without same-side chords unchanged", (): void => {
    const unchanged = requireRecoveryValue(refineRecoveryChartBoundaryChords(square));
    assert.equal(unchanged.subdividedChords, 0);
    assert.deepEqual(unchanged.triangles, square.triangles);
    assert.deepEqual(unchanged.vertexKeys, square.vertexKeys);
  });

  test("refuses a same-side chord without two incident triangles", (): void => {
    const triangles: [number, number, number][] = [[0, 4, 1], [0, 2, 3]];
    const result = refineRecoveryChartBoundaryChords({ ...bulge, triangles });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.triangles");
    assert.match(result.errors[0]!.reason, /exactly two coherent incidents/u);
  });
});
