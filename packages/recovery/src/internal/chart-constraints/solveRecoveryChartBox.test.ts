import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoveryChartBoxSolve } from "@automovie/interface";
import { solveRecoveryChartBox } from "./solveRecoveryChartBox";

type Box = IAutoMovieRecoveryChartBoxSolve.IInput;
const box: Box = {
  hessian: [[[0, 1]]],
  rhs: [1, 0, 0],
  lower: [0, -1, -1],
  upper: [2, 1, 1],
  gradientTolerance: 0,
  maxIterations: 4,
};

function solve(input: Box): IAutoMovieRecoveryChartBoxSolve.IResult {
  const result = solveRecoveryChartBox(input);
  assert.ok(result.success);
  return result.value;
}

test("attains the identity objective and projected stationarity", (): void => {
  const converged = solve(box);
  const minimizer = [...converged.values];
  const expectedMinimizer: readonly number[] = [1, 0, 0];
  assert.equal(
    minimizer.length === expectedMinimizer.length &&
      minimizer.every((value, at) =>
        nclose(value, expectedMinimizer[at], 0),
      ),
    true,
    "identity Gram minimizer",
  );
  assert.equal(converged.iterations, 1, "identity Gram iteration count");
  assert.equal(
    nclose(converged.objective, -0.5, 0),
    true,
    "identity Gram objective",
  );
  assert.equal(
    nclose(converged.projectedGradient, 0, 0),
    true,
    "identity Gram projected gradient",
  );
});

test("retains a feasible coupled iterate and reports the unresolved gradient at the proposal cap", (): void => {
  const coupled: Box = {
    ...box,
    hessian: [
      [
        [0, 2],
        [1, 1],
      ],
      [
        [0, 1],
        [1, 2],
      ],
    ],
    rhs: [1, 0, 0, 0, 0, 0],
    maxIterations: 1,
  };
  const limitedBox = solve(coupled);
  assert.equal(
    limitedBox.iterations === 1 &&
      nclose(limitedBox.values[0], 1 / 3) &&
      nclose(limitedBox.projectedGradient, 1 / 3) &&
      nclose(limitedBox.objective, -2 / 9),
    true,
    "one coupled proposal leaves a positive projected gradient",
  );
});

test("preserves unseen feasible warm coordinates and an empty system", (): void => {
  const EXTREME = Number.MAX_VALUE;
  const unseen = solve({
    ...box,
    hessian: [[]],
    rhs: [0, 0, 0],
    lower: [-EXTREME, -1, -1],
    upper: [EXTREME, 1, 1],
    initialValues: [-EXTREME, 0, 0],
  });
  assert.deepStrictEqual(
    [...unseen.values, unseen.iterations, unseen.projectedGradient],
    [-EXTREME, 0, 0, 0, 0],
    "unseen finite warm start stays unchanged",
  );
  assert.deepStrictEqual(
    [...solve({ ...box, hessian: [], rhs: [] }).values],
    [],
    "empty box has no coordinates",
  );
});

test("refuses malformed dimensions, limits, bounds and Gram addresses", (): void => {
  const boxRefusals: [string, Partial<Box>, string][] = [
    ["zero cap", { maxIterations: 0 }, "budgets"],
    ["negative gradient tolerance", { gradientTolerance: -1 }, "budgets"],
    ["reversed endpoints", { lower: [3, -1, -1] }, "endpoints"],
    ["short RHS", { rhs: [1, 0] }, "budgets"],
    [
      "infeasible warm start",
      { initialValues: [3, 0, 0] },
      "feasible original",
    ],
    ["outside Gram column", { hessian: [[[1, 1]]] }, "Sparse Gram"],
  ];
  for (const [name, edit, reason] of boxRefusals) {
    const result = solveRecoveryChartBox({ ...box, ...edit });
    assert.ok(!result.success, name);
    assert.equal(result.value, null, name);
    assert.ok(result.errors[0]?.reason.includes(reason), name);
  }
});

test("clamps independent axes and leaves the prior input and result untouched", (): void => {
  // For an identity Gram row, the unconstrained minimum is RHS, axis by axis.
  const initialValues: number[] = [1, 0, 0];
  const input: Box = { ...box, rhs: [4, -2, 0.25], initialValues };
  const first = solve(input);
  assert.deepEqual([...first.values], [2, -1, 0.25]);
  assert.equal(first.projectedGradient, 0);
  assert.deepEqual([...initialValues], [1, 0, 0]);
  const second = solve({ ...input, rhs: [0, 0, 0] });
  assert.deepEqual([...second.values], [0, 0, 0]);
  assert.deepEqual([...first.values], [2, -1, 0.25]);
});

test("refuses an asymmetric Gram row before attempting a proposal", (): void => {
  const refused = solveRecoveryChartBox({
    ...box,
    hessian: [[[0, 2], [1, 1]], [[1, 2]]],
    rhs: [0, 0, 0, 0, 0, 0],
  });
  assert.ok(!refused.success);
  assert.equal(refused.value, null);
  assert.equal(refused.errors[0]?.path, "$input.hessian[0]");
  assert.match(refused.errors[0]!.reason, /Gram reciprocity must be exactly symmetric/);
});

test("retains the last feasible iterate when a proposed objective overflows", (): void => {
  const result = solveRecoveryChartBox({
    ...box,
    rhs: [1e308, 0, 0],
    upper: [1e308, 1, 1],
  });
  assert.ok(!result.success && result.value !== null);
  assert.deepEqual([...result.value.values], [0, 0, 0]);
  assert.equal(result.value.objective, 0);
  assert.equal(result.value.projectedGradient, 1e308);
  assert.equal(result.errors[0]?.path, "$input.hessian[0]");
  assert.match(result.errors[0]!.reason, /quadratic evaluation is unrepresentable/);
});
