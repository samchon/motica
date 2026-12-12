import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieVector3Tuple, IAutoMovieRecoveryChartLeafFit } from "@automovie/interface";

import { createRecoveryChartLeafControls } from "../chart-fitting/createRecoveryChartLeafControls";
import { fitRecoveryBezierPolyline } from "../polyline-fitting/fitRecoveryBezierPolyline";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { prepareRecoveryChartLeafBoundary } from "./prepareRecoveryChartLeafBoundary";

describe("prepareRecoveryChartLeafBoundary", (): void => {
  const corners: AutoMovieVector3Tuple[] = [[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0]];
  // Sides 0..3 are v = 0, u = 1, v = 1 and u = 0, each oriented by increasing phase.
  const sides: [AutoMovieVector3Tuple, AutoMovieVector3Tuple][] = [
    [corners[0], corners[1]],
    [corners[1], corners[2]],
    [corners[3], corners[2]],
    [corners[0], corners[3]],
  ];
  const registry = requireRecoveryValue(createRecoveryChartLeafControls({ leaves: [{ id: "root", bounds: [0, 1, 0, 1] }], maxControls: 64 }));

  test("fixes the twelve collar coefficients on the boundary lines and leaves the interior free", (): void => {
    const controls = requireRecoveryValue(prepareRecoveryChartLeafBoundary(input(sides), registry));
    assert.equal(controls.length, 16);
    const fixed = controls.filter((p): p is Readonly<AutoMovieVector3Tuple> => p !== null);
    assert.equal(fixed.length, 12);
    for (const p of fixed) {
      assert.equal(p[2], 0);
      assert.ok([p[0], p[1]].some((x: number): boolean => Math.abs(x) <= 1e-9 || Math.abs(x - 100) <= 1e-9), p.join(","));
    }
    // The four chart corners are the authoritative curve endpoints, bit for bit.
    for (const corner of corners)
      assert.ok(fixed.some((p): boolean => p.every((x: number, k: number): boolean => x === corner[k])), corner.join(","));
  });

  test("refuses boundary curves that disagree at a shared corner", (): void => {
    const shifted: [AutoMovieVector3Tuple, AutoMovieVector3Tuple][] = [sides[0], [[100, 1, 0], corners[2]], sides[2], sides[3]];
    const result = prepareRecoveryChartLeafBoundary(input(shifted), registry);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, /disagree at a shared corner/u);
  });

  function input(curves: [AutoMovieVector3Tuple, AutoMovieVector3Tuple][]): IAutoMovieRecoveryChartLeafFit.IInput {
    return {
      name: "square",
      verticesMm: [...corners, [50, 50, 0]],
      triangles: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
      parameters: [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]],
      curves: curves.map((pointsMm, k: number) =>
        requireRecoveryValue(fitRecoveryBezierPolyline({
          name: `square.boundary.${k}`,
          pointsMm,
          closed: false,
          corners: [],
          toleranceMm: 1e-4,
          maxSpans: 4,
          parameterization: "chord",
        }))),
      knots: [[0, 1], [0, 1], [0, 1], [0, 1]],
      toleranceMm: 1e-4,
      maxPatches: 9,
      maxIterations: 1000,
      maxObservationRows: 250_000,
      maxRefinements: 0,
    };
  }
});
