import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieEngineSparseQuadratic } from "../../index";

import { prepareSparseQuadratic } from "./prepareSparseQuadratic";

describe("sparse quadratic program", () => {
  test("reuses one pattern when fixed rows open, flip sides, clear and return", () => {
    const column = { rows: 1, columns: 1, start: [0, 1], index: [0], value: [1] };
    const data = { hessian: { ...column, value: [2] }, constraints: column, linear: [-6] };
    const solve = prepareSparseQuadratic(data).solve;
    // The objective is (x - 3)² - 9. Each answer is the nearest permitted point.
    for (const [lower, upper, x, cost] of [
      [1, 1, 1, -5],
      [1, 5, 3, -9],
      [4, 4, 4, -8],
      [-Infinity, 2, 2, -8],
      [4, Infinity, 4, -8],
      [-Infinity, Infinity, 3, -9],
      [-Infinity, 2, 2, -8],
    ]) {
      solved(solve({ ...data, lower: [lower!], upper: [upper!] }), [x!], cost!);
    }
  });

  test("adopts in-place Hessian, constraint and objective updates on an existing binding", () => {
    const hessian = { rows: 1, columns: 1, start: [0, 1], index: [0], value: [2] };
    const constraints = { ...hessian, value: [1] };
    const data = { hessian, constraints, linear: [-6], lower: [0], upper: [2] };
    const solve = prepareSparseQuadratic(data).solve;
    solved(solve(data), [2], -8);
    hessian.value[0] = 4;
    solved(solve(data), [1.5], -4.5);
    hessian.value[0] = 2;
    constraints.value[0] = 2;
    solved(solve(data), [1], -5);
    constraints.value[0] = 1;
    data.linear[0] = -2;
    solved(solve(data), [1], -1);
    data.linear[0] = -6;
    solved(solve(data), [2], -8);
  });

  test("scales a changed linear term by the kept equilibration and solves as a fresh preparation does", () => {
    const pattern = {
      hessian: { rows: 2, columns: 2, start: [0, 1, 3], index: [0, 0, 1], value: [4, 1, 2] },
      constraints: { rows: 3, columns: 2, start: [0, 2, 4], index: [0, 1, 0, 2], value: [1, 1, 1, 1] },
    };
    const reused = prepareSparseQuadratic(pattern).solve;
    // A penalty raise rewrites only q, as an epigraph cost does, on one
    // linearisation's bounds; each answer is the fresh preparation's.
    for (const linear of [[1, 1], [10, -3], [3, 4], [-0.5, 2], [1, 1]]) {
      const problem = {
        ...pattern,
        linear,
        lower: [-Infinity, -2, -1],
        upper: [1, 0.9, 0.65],
      };
      const got = reused(problem);
      const fresh = prepareSparseQuadratic(pattern).solve(problem);
      assert.ok(got.success && fresh.success, JSON.stringify([got, fresh]));
      assert.ok(fresh.value.type === "solved");
      solved(got, fresh.value.x, fresh.value.cost);
    }
  });

  test("updates a coupled Hessian and recovers after both refusal statuses", () => {
    const data = {
      hessian: { rows: 2, columns: 2, start: [0, 1, 3], index: [0, 0, 1], value: [4, 1, 2] },
      constraints: { rows: 3, columns: 2, start: [0, 2, 4], index: [0, 1, 0, 2], value: [1, 1, 1, 1] },
      linear: [1, 1],
      lower: [1, 0, 0],
      upper: [1, 0.9, 0.65],
    };
    const solve = prepareSparseQuadratic(data).solve;
    // Substitute y=1-x: before clipping, the objective is 2*x² - x + 2.
    // y<=0.65 forces x>=0.35.
    solved(solve(data), [0.35, 0.65], 1.895);
    data.upper[2] = 0.9;
    solved(solve(data), [0.25, 0.75], 1.875);
    data.upper[2] = 0.65;
    const infeasible = solve({ ...data, upper: [1, 0.4, 0.4] });
    assert.ok(!infeasible.success);
    assert.equal(infeasible.value, null);
    assert.equal(infeasible.errors[0]?.quadraticStatus, "infeasible");
    assert.equal(infeasible.errors[0]?.kind, "range");

    // Along (-t,t) the rank-one Hessian vanishes and the objective is -2*t.
    const unbounded = solve({
      ...data,
      hessian: { ...data.hessian, value: [1, 1, 1] },
      linear: [1, -1],
      lower: [-Infinity, -Infinity, -Infinity],
      upper: [1, 1, Infinity],
    });
    assert.ok(!unbounded.success);
    assert.equal(unbounded.value, null);
    assert.equal(unbounded.errors[0]?.quadraticStatus, "unbounded");
    assert.equal(unbounded.errors[0]?.kind, "range");
    solved(solve({
      ...data,
      hessian: { ...data.hessian, value: [2, 0, 2] },
      constraints: { ...data.constraints, value: [2, 1, 2, 1] },
      lower: [2, -Infinity, -Infinity],
      upper: [2, Infinity, Infinity],
    }), [0.5, 0.5], 1.5);
    solved(solve(data), [0.35, 0.65], 1.895);
  });

  test("owns the sparsity structure and rejects a different slot order", () => {
    const hessian = { rows: 2, columns: 2, start: [0, 1, 2], index: [0, 1], value: [2, 2] };
    const constraints = { rows: 1, columns: 2, start: [0, 1, 2], index: [0, 0], value: [1, 1] };
    const solve = prepareSparseQuadratic({ hessian, constraints }).solve;
    const data = { hessian: { ...hessian, index: [0, 1] }, constraints, linear: [-2, -4], lower: [1], upper: [1] };
    hessian.index[1] = 0;
    // On x+y=1 the derivatives agree at x=0, y=1.
    solved(solve(data), [0, 1], -3);
    assert.throws(() => solve({ ...data, hessian }), /differs from its prepared pattern/);
  });

  test("reuses numeric equilibration on RHS-only updates bit-identically and isolates bScratch/stateBuffer across refusals and active-set changes", () => {
    const pattern = {
      hessian: { rows: 2, columns: 2, start: [0, 1, 3], index: [0, 0, 1], value: [4, 1, 2] },
      constraints: { rows: 3, columns: 2, start: [0, 2, 4], index: [0, 1, 0, 2], value: [1, 1, 1, 1] },
    };
    const reused = prepareSparseQuadratic(pattern).solve;

    const cases: readonly { lower: number[]; upper: number[] }[] = [
      { lower: [1, 0, 0], upper: [1, 0.9, 0.65] },
      // RHS-only update (same active pattern -> reuses numeric equilibration + bScratch).
      { lower: [1, 0, 0], upper: [1, 0.9, 0.85] },
      // Active-set pattern change (fewer active bounds).
      { lower: [-Infinity, 0, -Infinity], upper: [2, 0.7, Infinity] },
      // Infeasible refusal must not taint bScratch/stateBuffer.
      { lower: [1, 0.8, 0.8], upper: [1, 0.9, 0.9] },
      // Return to original active pattern + RHS.
      { lower: [1, 0, 0], upper: [1, 0.9, 0.65] },
      // Second RHS-only update after returning.
      { lower: [1, 0, 0], upper: [1, 0.9, 0.85] },
    ];

    for (const bounds of cases) {
      const problem = {
        hessian: { ...pattern.hessian, value: [...pattern.hessian.value] },
        constraints: { ...pattern.constraints, value: [...pattern.constraints.value] },
        linear: [1, 1],
        lower: bounds.lower,
        upper: bounds.upper,
      };
      const got = reused(problem);
      const fresh = prepareSparseQuadratic(pattern).solve(problem);
      assert.equal(got.success, fresh.success);
      if (got.success && fresh.success) {
        assert.ok(got.value.type === "solved" && fresh.value.type === "solved");
        assert.ok(Object.is(got.value.cost, fresh.value.cost), `cost mismatch: ${got.value.cost} vs ${fresh.value.cost}`);
        assert.equal(got.value.x.length, fresh.value.x.length);
        for (let i: number = 0; i < got.value.x.length; ++i)
          assert.ok(Object.is(got.value.x[i], fresh.value.x[i]), `x[${i}] mismatch`);
      } else if (!got.success && !fresh.success) {
        assert.equal(got.value, null);
        assert.equal(fresh.value, null);
        assert.equal(got.errors[0]?.quadraticStatus, fresh.errors[0]?.quadraticStatus);
      }
    }
  });
});

function solved(
  result: AutoMovieEngineSparseQuadratic.IResult,
  expected: readonly number[],
  cost: number,
): void {
  assert.ok(result.success, JSON.stringify(result));
  const value = result.value;
  assert.ok(value.type === "solved");
  assert.equal(value.x.length, expected.length);
  expected.forEach((entry, i) => assert.ok(Math.abs(value.x[i]! - entry) < 1e-7));
  assert.ok(Math.abs(value.cost - cost) < 1e-7);
}
