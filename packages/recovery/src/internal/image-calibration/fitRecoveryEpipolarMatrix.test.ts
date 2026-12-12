import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryEpipolarMatrixFitting } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { fitRecoveryEpipolarMatrix } from "./fitRecoveryEpipolarMatrix";

describe("fitRecoveryEpipolarMatrix", (): void => {
  const first: [number, number][] = [
    [0, 0],
    [10, 5],
    [20, -5],
    [-10, 15],
    [5, -20],
    [30, 10],
    [-25, -10],
    [15, 25],
  ];
  const shift: number[] = [3, 5, 2, 7, 4, 6, 1, 8];
  const second: [number, number][] = first.map(
    (point: [number, number], at: number): [number, number] => [point[0] + shift[at]!, point[1]],
  );

  test("recovers horizontal epipolar constraints from eight pairs", (): void => {
    const fitted: IAutoMovieRecoveryEpipolarMatrixFitting.IResult = requireRecoveryValue(fitRecoveryEpipolarMatrix(first, second, 1e-9, 64));
    const m: number[] = fitted.matrix;
    assert.ok(nclose(Math.hypot(...m), 1, 1e-9), "unit norm");
    assert.ok([0, 1, 2, 3, 4, 6, 8].every((at: number): boolean => nclose(m[at]!, 0, 1e-6)), "only the translation entries");
    assert.ok(nclose(Math.abs(m[5]!), Math.SQRT1_2, 1e-6) && nclose(m[5]! + m[7]!, 0, 1e-6), "equal and opposite entries");
  });

  test("refuses seven pairs", (): void => {
    const result = fitRecoveryEpipolarMatrix(first.slice(0, 7), second.slice(0, 7), 1e-9, 64);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors[0]?.value, { first: 7, second: 7 });
    assert.match(result.errors[0]!.reason, /at least eight paired points required/u);
  });

  test("preserves the degenerate destination population's original address", (): void => {
    const coincident: [number, number][] = first.map(() => [8, 8]);
    const result = fitRecoveryEpipolarMatrix(first, coincident, 1e-9, 64);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.second");
    assert.match(result.errors[0]!.reason, /coincident or unrepresentable normalization/);
  });
});
