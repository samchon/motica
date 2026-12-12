import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartFit } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartFitReport } from "./createRecoveryChartFitReport";
import { createRecoveryChartFitSystem } from "./createRecoveryChartFitSystem";
import { prepareRecoveryChartFit } from "./prepareRecoveryChartFit";
import { solveRecoveryChartFit } from "./solveRecoveryChartFit";

describe("createRecoveryChartFitReport", (): void => {
  // One bicubic patch whose sixteen controls all share control 0, observed once.
  const sample: IAutoMovieRecoveryChartFit.IInput = {
    controls: [[1, 2, 3]],
    patches: [{ id: "patch.0", controlIds: new Array<number>(16).fill(0), parameterBounds: [0.2, 0.6, 0.3, 0.9] }],
    observations: [{ patch: 0, u: 0.25, v: 0.75, pointMm: [1, 2, 3], weight: 1 }],
    enclosureMm: { lower: [0, 0, 0], upper: [3, 4, 5] },
    toleranceMm: 0.01,
    gradientTolerance: 1e-9,
    maxIterations: 6,
  };
  function report(input: IAutoMovieRecoveryChartFit.IInput): IAutoMovieRecoveryChartFit.IResult {
    const prepared = prepareRecoveryChartFit(input);
    assert.ok(prepared.success);
    const system = createRecoveryChartFitSystem(input, prepared.value);
    assert.ok(system.success);
    const solved = solveRecoveryChartFit(input, prepared.value, system.value);
    assert.ok(solved.success);
    return requireRecoveryValue(createRecoveryChartFitReport(input, prepared.value, system.value, solved.value));
  }

  test("qualifies an exact fit with zero residual", (): void => {
    const exact = report(sample);
    assert.equal(exact.qualified, true);
    assert.ok(Math.abs(exact.rmsMm) <= 1e-12);
  });

  test("reports the residual of a fixed control that misses its observation", (): void => {
    // A fixed constant patch at (1,2,3) observed at (1,2,4) leaves a 1 mm residual.
    const missed = report({ ...sample, observations: [{ ...sample.observations[0], pointMm: [1, 2, 4] }] });
    assert.ok(Math.abs(missed.rmsMm - 1) <= 1e-12);
    assert.equal(missed.qualified, false);
  });
});
