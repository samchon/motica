import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartFit } from "@automovie/interface";

import { prepareRecoveryChartFit } from "./prepareRecoveryChartFit";

describe("prepareRecoveryChartFit", (): void => {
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

  test("leaves no unknown for a fixed control and one for a free control", (): void => {
    const fixed = prepareRecoveryChartFit(sample);
    assert.ok(fixed.success);
    assert.equal(fixed.value.unknowns, 0);
    const prepared = prepareRecoveryChartFit({ ...sample, controls: [null] });
    assert.ok(prepared.success);
    const free = prepared.value;
    assert.equal(free.unknowns, 1);
    assert.equal(free.totalWeight, 1);
    assert.deepEqual([free.lower, free.upper], [[0, 0, 0], [3, 4, 5]]);
  });

  test("evaluates the cubic Bernstein basis for patch rows", (): void => {
    const prepared = prepareRecoveryChartFit(sample);
    assert.ok(prepared.success);
    assert.deepEqual(prepared.value.basis(0.5), [1 / 8, 3 / 8, 3 / 8, 1 / 8]);
  });

  test("refuses a fixed control outside the enclosure, a short patch and reversed bounds", (): void => {
    const [observation] = sample.observations;
    const cases: [Partial<IAutoMovieRecoveryChartFit.IInput>, string, RegExp][] = [
      [{ controls: [[9, 2, 3]] }, "$input.controls[0]", /lie in the declared enclosure/u],
      [{ patches: [{ ...sample.patches[0], controlIds: [0, 0, 0] }] }, "$input.patches[0].controlIds", /sixteen valid control identities/u],
      [{ patches: [{ ...sample.patches[0], parameterBounds: [0.6, 0.2, 0.3, 0.9] }] }, "$input.patches[0].parameterBounds", /ordered normalized U and V intervals/u],
      [{ observations: [] }, "$input.observations", /positive fit budgets are required/u],
      [{ observations: [{ ...observation, pointMm: [9, 2, 3] }] }, "$input.observations[0]", /point correspondences are required/u],
    ];
    for (const [changes, path, reason] of cases) {
      const result = prepareRecoveryChartFit({ ...sample, ...changes });
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.path, path);
      assert.match(result.errors[0]!.reason, reason);
    }
  });
});
