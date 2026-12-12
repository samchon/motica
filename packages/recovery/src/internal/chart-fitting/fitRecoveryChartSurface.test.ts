import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoveryChartSurface } from "@automovie/interface";
import { fitRecoveryChartSurface } from "./fitRecoveryChartSurface";

type Input = IAutoMovieRecoveryChartSurface.IFitInput;
const square: Input = {
  name: "planar square",
  verticesMm: [[0, 0, 0], [100, 0, 0], [100, 100, 0], [0, 100, 0], [50, 50, 0]],
  triangles: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
  sides: [[0, 1], [1, 2], [3, 2], [0, 3]],
  toleranceMm: 1e-4,
  maxSpans: 4,
  cornerDegrees: 10,
  maxPatches: 9,
  maxIterations: 1000,
  maxRefinements: 0,
};

test("registers the four sides and recovers a planar square in physical millimetres", (): void => {
  const fitted = fitRecoveryChartSurface(square);
  assert.ok(fitted.success);
  const result = fitted.value;
  assert.ok(result.qualified, result.joint.diagnostics.join("\n"));
  assert.deepEqual(result.map.parameters, [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]);
  assert.deepEqual(result.partition, { u: [0, 1], v: [0, 1] });
  assert.equal(result.boundary.length, 4);
  assert.equal(result.continuity, "C0-only");
  // One centre, four edge strips and four corners cover the single-span sides.
  assert.equal(result.patches.length, 9);
  // A 100 mm square has area 10,000 mm². Admission measures the numerical
  // fit against its declared sampled-position tolerance.
  assert.equal(result.areaObservation.sourceAreaMm2, 10_000);
  assert.ok(result.areaObservation.qualified);
  assert.ok(Math.abs((result.areaObservation.integratedAreaMm2 ?? 0) - 10_000) < 1e-8);
  assert.ok(result.joint.maximumMm <= square.toleranceMm);
});

test("refuses incomplete and inconsistent boundary registration before fitting", (): void => {
  const cases: readonly [Partial<Input>, RegExp][] = [
    [{ sides: [[0], square.sides[1], square.sides[2], square.sides[3]] }, /Four nonempty/],
    [{ sides: [[0, 5], square.sides[1], square.sides[2], square.sides[3]] }, /Four nonempty/],
    [{ sides: [[0, 0, 1], square.sides[1], square.sides[2], square.sides[3]] }, /collapsed observation edge/],
    [{ sides: [square.sides[0], square.sides[1], [2, 3], square.sides[3]] }, /disagree at a private chart corner/],
    [{ boundaries: [] }, /supply all four chart boundaries/],
    [{ maxPatches: 8 }, /Boundary collar exceeds maxLeaves/],
    [{ maxObservationRows: 48 }, /Area-observation and refinement budgets/],
  ];
  for (const [changes, error] of cases) {
    const result = fitRecoveryChartSurface({ ...square, ...changes });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, error);
  }
});
