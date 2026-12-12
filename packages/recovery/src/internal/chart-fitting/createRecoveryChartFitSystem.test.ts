import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieRecoveryChartFit,
  IAutoMovieRecoveryChartFitPrepare,
} from "@automovie/interface";

import { createRecoveryChartFitSystem } from "./createRecoveryChartFitSystem";

const input: IAutoMovieRecoveryChartFit.IInput = {
  controls: [null],
  patches: [{ id: "one slot", controlIds: Array<number>(16).fill(0) }],
  observations: [{ patch: 0, u: 0, v: 0, pointMm: [1, 2, 3], weight: 2 }],
  enclosureMm: { lower: [0, 0, 0], upper: [4, 4, 4] },
  toleranceMm: 1e-9,
  gradientTolerance: 1e-12,
  maxIterations: 4,
};

const prepared: IAutoMovieRecoveryChartFitPrepare.IResult = {
  lower: [0, 0, 0],
  upper: [4, 4, 4],
  origin: [2, 2, 2],
  scale: 4,
  slots: Int32Array.of(0),
  maximumRowBudget: 1,
  reduced: {
    independent: [0],
    expressions: [{ constant: [0, 0, 0], terms: [{ id: 0, weight: 1 }] }],
    maximumTerms: 1,
    maximumDepth: 0,
    minimumWeight: 1,
    maximumWeightSumError: 0,
  },
  unknowns: 1,
  normalizedConstants: [[0, 0, 0]],
  totalWeight: 2,
  basis: (): number[] => [1, 0, 0, 0],
};

test("assembles one normalized positional row with known Gram, RHS, rank and constant", (): void => {
  const assembled = createRecoveryChartFitSystem(input, prepared);
  assert.ok(assembled.success);
  const result = assembled.value;

  // The corner coefficient and normalized weight are both 1. Half the
  // squared length of the normalized target (-1/4, 0, 1/4) is 1/16.
  assert.deepEqual([...result.diagonal], [1]);
  assert.deepEqual(result.hessian, [new Map([[0, 1]])]);
  assert.deepEqual([...result.rhs], [-0.25, 0, 0.25]);
  assert.equal(result.leastSquaresConstant, 1 / 16);
  assert.equal(result.dataRowRank, 1);
  assert.equal(result.observationRank, 1);
  assert.equal(result.maximumRowTerms, 1);
  assert.equal(result.physicalJetRows, 0);
  assert.equal(result.unseen, 0);
});
