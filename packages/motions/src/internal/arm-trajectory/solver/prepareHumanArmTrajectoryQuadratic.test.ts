import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanQuadraticProgram } from "@automovie/interface";

import { prepareHumanQuadraticValue } from "../../quadratic/prepareHumanQuadraticValue";
import { prepareHumanArmTrajectoryQuadratic } from "./prepareHumanArmTrajectoryQuadratic";

test("reuses a positive-penalty model across penalty and trust changes", () => {
  const rows: readonly IAutoMovieMotionHumanQuadraticProgram.IRow[] = [
    { index: [0], coef: [1], l: 1, u: Infinity, weight: 1 },
    { index: [0], coef: [1], l: -Infinity, u: 0.8 },
  ];
  let reads: number = 0;
  const model: IAutoMovieMotionHumanQuadraticProgram.IProblem = {
    n: 1,
    band: 0,
    p: [Float64Array.of(1)],
    q: Float64Array.of(0),
    get rows(): readonly IAutoMovieMotionHumanQuadraticProgram.IRow[] {
      ++reads;
      return rows;
    },
  };
  const solve = prepareHumanArmTrajectoryQuadratic(model);
  const value = prepareHumanQuadraticValue(model);
  // Below 1, the unconstrained minimum of x²/2 + penalty * (1-x) is x = penalty.
  for (const [penalty, bound, expected, preparations] of [
    [0.25, 2, 0.25, 1],
    [0.75, 2, 0.75, 1],
    [0.75, 0.1, 0.1, 1],
    [0, 2, 0, 2],
    [1.5, 2, 0.8, 2],
  ] as const) {
    const result: ReturnType<typeof solve> = solve(
      [{ l: -bound, u: bound }],
      penalty,
    );
    assert.ok(result.success);
    const x: Float64Array = result.value;
    assert.ok(nclose(x[0]!, expected, 1e-7));
    assert.ok(
      nclose(
        value(x, undefined, penalty),
        expected ** 2 / 2 + penalty * (1 - expected),
        1e-7,
      ),
    );
    assert.equal(
      reads,
      1 + preparations,
      "one read for value and one per sparse structure",
    );
  }
});

test("charges a screened soft bound when the trust box expands past it", () => {
  const solve = prepareHumanArmTrajectoryQuadratic({
    n: 1,
    band: 0,
    p: [Float64Array.of(1)],
    q: Float64Array.of(1),
    rows: [{ index: [0], coef: [-1], l: -Infinity, u: 0.5, weight: 1 }],
  });
  for (const bound of [0.1, 0.05]) {
    const result: ReturnType<typeof solve> = solve([{ l: -bound, u: bound }], 1.5);
    assert.ok(result.success && nclose(result.value[0]!, -bound, 1e-7));
  }
  // The unpenalized minimum is -1. Below -1/2 the hinge raises it to -1/2.
  const expanded: ReturnType<typeof solve> = solve([{ l: -2, u: 2 }], 1.5);
  assert.ok(expanded.success && nclose(expanded.value[0]!, -0.5, 1e-7));
});

test("keeps the numerical cause when a sparse arm subproblem ends without a step", () => {
  const solve: ReturnType<typeof prepareHumanArmTrajectoryQuadratic> =
    prepareHumanArmTrajectoryQuadratic({
      n: 2,
      band: 1,
      p: [Float64Array.of(1, 1), Float64Array.of(1)],
      q: Float64Array.of(1, -1),
      rows: [{ index: [0, 1], coef: [1, 1], l: -Infinity, u: 1 }],
    });
  const infeasible: ReturnType<typeof solve> = solve([{ l: 1, u: 0 }, { l: -Infinity, u: Infinity }], 0);
  assert.equal(infeasible.success, false);
  assert.equal(infeasible.value, null);
  assert.equal(infeasible.errors[0]!.quadraticStatus, "infeasible");
  assert.equal(infeasible.errors[0]!.domain, "constraint");
  assert.match(infeasible.errors[0]!.reason, /infeasible/);

  const unbounded: ReturnType<typeof solve> =
    solve([{ l: -Infinity, u: 1 }, { l: -Infinity, u: Infinity }], 0);
  assert.equal(unbounded.success, false);
  assert.equal(unbounded.value, null);
  assert.equal(unbounded.errors[0]!.quadraticStatus, "unbounded");
  assert.match(unbounded.errors[0]!.reason, /without a lower bound/);
});
