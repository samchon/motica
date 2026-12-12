import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieRecoveryChartBoundary,
  IAutoMovieRecoveryChartLeafAssembly,
  IAutoMovieRecoveryChartLeafFit,
} from "@automovie/interface";

import { createRecoveryChartBoundary } from "../chart-boundaries/createRecoveryChartBoundary";
import { fitRecoveryBezierPolyline } from "../polyline-fitting/fitRecoveryBezierPolyline";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { assembleRecoveryChartLeaf } from "./assembleRecoveryChartLeaf";
import { fitRecoveryChartLeaf } from "./fitRecoveryChartLeaf";

describe("assembleRecoveryChartLeaf", (): void => {
  // A planar 100 mm square; sides 0..3 are v = 0, u = 1, v = 1 and u = 0 by increasing phase.
  const verticesMm: AutoMovieVector3Tuple[] = [[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0], [50, 50, 0]];
  const sides: [number, number][] = [[0, 1], [1, 2], [3, 2], [0, 3]];
  const input: IAutoMovieRecoveryChartLeafFit.IInput = {
    name: "square",
    verticesMm,
    triangles: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
    parameters: [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]],
    curves: sides.map(([a, b], k: number) =>
      requireRecoveryValue(fitRecoveryBezierPolyline({
        name: `square.boundary.${k}`,
        pointsMm: [verticesMm[a], verticesMm[b]],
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
  const result = fitRecoveryChartLeaf(input);
  assert.ok(result.success);
  const fitted: IAutoMovieRecoveryChartLeafFit.IResult = result.value;
  const owner = createRecoveryChartBoundary({ toleranceMm: 1e-4, maxSpans: 4, cornerDegrees: 45 });
  const boundaries: IAutoMovieRecoveryChartBoundary.IFittedBoundary[] = sides.map(([a, b]) =>
    requireRecoveryValue(owner.get([`v${a}`, `v${b}`], [verticesMm[a], verticesMm[b]])));
  const chart: IAutoMovieRecoveryChartLeafAssembly.IChartsItem = {
    name: "square",
    controlsMm: fitted.controlsMm,
    patches: fitted.patches,
    boundaries,
    leafLayout: fitted.leafLayout,
  };

  test("binds every outer edge to one canonical span authority per side", (): void => {
    const result: IAutoMovieRecoveryChartLeafAssembly.IResult = requireRecoveryValue(assembleRecoveryChartLeaf([chart]));
    assert.deepEqual(result.patches, fitted.patches.map((p) => ({ id: p.id, controlIds: [...p.controlIds] })));
    const outer = result.boundaryAuthorities.filter((a): boolean => !a.id.startsWith("square.master."));
    assert.deepEqual(outer.map((a) => a.id).sort(), boundaries.map((b) => `${b.id}.span.0`).sort());
    // Each side authority appends its four canonical controls after the chart controls.
    assert.equal(result.controlsMm.length, fitted.controlsMm.length + 4 * outer.length);
    for (const [k, boundary] of boundaries.entries()) {
      const authority = outer.find((a): boolean => a.id === `${boundary.id}.span.0`);
      assert.ok(authority !== undefined, `side ${k}`);
      assert.deepEqual(authority.controlIds.map((id: number) => result.controlsMm[id]), boundary.canonicalCurve.spans[0], `side ${k}`);
    }
    // The collar reproduces the straight canonical sides, so restrictions agree.
    assert.ok(result.maximumCanonicalRestrictionDifferenceMm <= 1e-9, String(result.maximumCanonicalRestrictionDifferenceMm));
    assert.equal(result.unmatchedBoundarySpans, 0);
    for (const binding of result.boundaryBindings) assert.notEqual(binding.start, binding.end);
  });

  test("refuses an outer leaf whose master crosses a canonical knot", (): void => {
    const split = { ...boundaries[0], knots: [0, 0.4, 1], canonicalKnots: [0, 0.4, 1] };
    const rejected: ReturnType<typeof assembleRecoveryChartLeaf> = assembleRecoveryChartLeaf([
      { ...chart, boundaries: [split, ...boundaries.slice(1)] },
    ]);
    assert.ok(!rejected.success);
    assert.equal(rejected.value, null);
    assert.match(rejected.errors[0]?.path ?? "", /^\$input\.charts\[0\]\.leafLayout\.edges\[\d+\]$/u);
    assert.match(rejected.errors[0]?.reason ?? "", /crosses a canonical cubic knot/u);
  });
});
