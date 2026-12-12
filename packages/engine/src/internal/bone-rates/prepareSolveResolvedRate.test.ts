import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { prepareSolveResolvedRate } from "./prepareSolveResolvedRate";


describe("prepareSolveResolvedRate", () => {
  test("solves an ordered task with an independent infinity-norm condition estimate", () => {
    const rows: number[][] = [
      [2, 1, -1],
      [0, 4, 2],
      [0, 0, 5],
    ];
    const rhs: number[] = [3, -6, 5];
    const scale: number[] = [1, 1, 1];
    const solve = prepareSolveResolvedRate(scale);
    const first = solve(rows, rhs);
    assert.ok(first.success && first.value.type === "solved", JSON.stringify(first));
    assert.deepEqual(first.value.velocity, [3, -2, 1]);
    assert.deepEqual(first.value.residual, [0, 0, 0]);
    assert.deepEqual(first.value.scaledResidual, [0, 0, 0]);
    // The largest row sums of the matrix and its inverse are 6 and 31/40.
    assert.ok(Math.abs(first.value.conditionEstimate - 93 / 20) <= 1e-12);
    first.value.velocity[0] = 99;
    first.value.residual[0] = 99;
    first.value.scaledResidual[0] = 99;
    const second = solve(rows, rhs);
    assert.ok(second.success && second.value.type === "solved");
    assert.deepEqual(second.value.velocity, [3, -2, 1]);
    assert.deepEqual(second.value.residual, [0, 0, 0]);
    assert.deepEqual(second.value.scaledResidual, [0, 0, 0]);
    assert.deepEqual(rows, [
      [2, 1, -1],
      [0, 4, 2],
      [0, 0, 5],
    ]);
    assert.deepEqual(rhs, [3, -6, 5]);
    assert.deepEqual(scale, [1, 1, 1]);
  });

  test("keeps rates and conditioning through physical row-unit conversions", () => {
    for (const unit of [1, 1000]) {
      const solve = prepareSolveResolvedRate([2 * unit, unit]);
      const result = solve(
        [
          [unit, 2 * unit],
          [3 * unit, -unit],
        ],
        [-unit, 11 * unit],
      );
      assert.ok(result.success && result.value.type === "solved");
      for (const [index, want] of [3, -2].entries())
        assert.ok(Math.abs(result.value.velocity[index]! - want) <= 1e-12);
      assert.ok(Math.abs(result.value.conditionEstimate - 4) <= 1e-12);
      for (const residual of [...result.value.residual, ...result.value.scaledResidual])
        assert.ok(Math.abs(residual) <= 1e-12);
      assert.ok(result.value.componentwiseBackwardError <= 1e-12);
      assert.ok(result.value.normwiseBackwardError <= 1e-12);
    }
  });

  test("reports the binary64 residual of one third", () => {
    const result = prepareSolveResolvedRate([1])([[3]], [1]);
    assert.ok(result.success && result.value.type === "solved");
    assert.deepEqual(result.value.velocity, [1 / 3]);
    assert.deepEqual(result.value.residual, [-(2 ** -54)]);
    assert.deepEqual(result.value.scaledResidual, [-(2 ** -54)]);
    assert.equal(result.value.inverseDefect, 2 ** -54);
    assert.equal(result.value.componentwiseBackwardError, 2 ** -55);
    assert.equal(result.value.normwiseBackwardError, 2 ** -55);
  });

  const refusals: readonly {
    name: string;
    rows: readonly (readonly number[])[];
    goal: readonly number[];
    scale: readonly number[];
    type: "singular" | "unsupported" | "unrepresentable";
  }[] = [
    {
      name: "dependent rows",
      rows: [
        [1, 2],
        [2, 4],
      ],
      goal: [3, 6],
      scale: [1, 1],
      type: "singular",
    },
    { name: "zero task", rows: [[0]], goal: [0], scale: [1], type: "singular" },
    { name: "empty task", rows: [], goal: [], scale: [], type: "unsupported" },
    {
      name: "non-square rows",
      rows: [[1, 2]],
      goal: [1],
      scale: [1],
      type: "unsupported",
    },
    {
      name: "missing goal",
      rows: [[1]],
      goal: [],
      scale: [1],
      type: "unsupported",
    },
    {
      name: "missing scale",
      rows: [[1]],
      goal: [1],
      scale: [],
      type: "unsupported",
    },
    {
      name: "zero scale",
      rows: [[1]],
      goal: [1],
      scale: [0],
      type: "unsupported",
    },
    {
      name: "negative scale",
      rows: [[1]],
      goal: [1],
      scale: [-1],
      type: "unsupported",
    },
    {
      name: "coefficient overflow",
      rows: [[Number.MAX_VALUE]],
      goal: [1],
      scale: [0.5],
      type: "unrepresentable",
    },
    {
      name: "goal overflow",
      rows: [[1]],
      goal: [Number.MAX_VALUE],
      scale: [0.5],
      type: "unrepresentable",
    },
    {
      name: "coefficient underflow",
      rows: [[Number.MIN_VALUE]],
      goal: [1],
      scale: [2],
      type: "unrepresentable",
    },
    {
      name: "goal underflow",
      rows: [[1]],
      goal: [Number.MIN_VALUE],
      scale: [2],
      type: "unrepresentable",
    },
    {
      name: "velocity overflow",
      rows: [[1e-308]],
      goal: [10],
      scale: [1],
      type: "unrepresentable",
    },
    {
      name: "residual magnitude overflow",
      rows: [[Number.MAX_VALUE]],
      goal: [Number.MAX_VALUE],
      scale: [1],
      type: "unrepresentable",
    },
  ];
  for (const { name, rows, goal, scale, type } of refusals)
    test(`classifies ${name}`, () => {
      const result = prepareSolveResolvedRate(scale)(rows, goal);
      assert.ok(!result.success, JSON.stringify(result));
      assert.equal(result.errors.length, 1);
      assert.equal(result.value.type, type);
    });
});
