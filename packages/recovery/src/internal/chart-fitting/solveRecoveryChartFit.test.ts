import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartFit } from "@automovie/interface";

import { createRecoveryChartFitSystem } from "./createRecoveryChartFitSystem";
import { prepareRecoveryChartFit } from "./prepareRecoveryChartFit";
import { solveRecoveryChartFit } from "./solveRecoveryChartFit";

describe("solveRecoveryChartFit", (): void => {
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
  function solve(input: IAutoMovieRecoveryChartFit.IInput) {
    const prepared = prepareRecoveryChartFit(input);
    assert.ok(prepared.success);
    const system = createRecoveryChartFitSystem(input, prepared.value);
    assert.ok(system.success);
    const solved = solveRecoveryChartFit(input, prepared.value, system.value);
    assert.ok(solved.success);
    return solved.value;
  }

  test("recovers a free constant patch from its single observation", (): void => {
    const solved = solve({ ...sample, controls: [null] });
    // A constant patch reproduces its control at every parameter, so the observation is the control.
    const [control] = solved.controls;
    assert.ok(control !== null && control !== undefined);
    control.forEach((x: number, k: number): void => assert.ok(Math.abs(x - [1, 2, 3][k]) <= 1e-9));
    assert.equal(solved.dependentEnclosureViolationMm, 0);
  });

  test("keeps a fixed control and fits a free constant patch to the weighted mean", (): void => {
    assert.deepEqual(solve(sample).controls, [[1, 2, 3]]);
    const [observation] = sample.observations;
    const weighted = solve({
      ...sample,
      controls: [null],
      observations: [
        { ...observation, pointMm: [0, 2, 3], weight: 1 },
        { ...observation, u: 0.5, pointMm: [3, 2, 3], weight: 2 },
      ],
    });
    // Least squares on a constant patch gives (1 * 0 + 2 * 3) / 3 = 2 mm in x.
    const [fitted] = weighted.controls;
    assert.ok(fitted !== null && fitted !== undefined);
    fitted.forEach((x: number, k: number): void => assert.ok(Math.abs(x - [2, 2, 3][k]) <= 1e-9));
  });
});
