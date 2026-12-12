import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieRecoveryChartCollar } from "@automovie/interface";

import { prepareRecoveryChartCollar } from "./prepareRecoveryChartCollar";

type Input = IAutoMovieRecoveryChartCollar.IInput;

const knots: Input["knots"] = [
  [0, 1 / 8, 1 / 2, 1],
  [0, 1 / 4, 7 / 8, 1],
  [0, 1 / 4, 3 / 4, 1],
  [0, 3 / 8, 3 / 4, 1],
];

test("covers one unit square with four independently cut sides, corners, and a center", (): void => {
  const admitted = prepareRecoveryChartCollar({ knots, maxLeaves: 13 });
  assert.ok(admitted.success);
  const result = admitted.value;
  assert.deepEqual(result.frame, { uL: 1 / 8, uR: 3 / 4, vD: 1 / 4, vU: 7 / 8 });
  assert.equal(result.initialLeaves, 13);
  assert.deepEqual(
    result.leaves.map((leaf) => leaf.id),
    [
      "corner.bottom-left", "corner.bottom-right", "corner.top-left", "corner.top-right", "center",
      "bottom.0", "bottom.1", "right.0", "top.0", "top.1", "left.0", "left.1", "left.2",
    ],
  );

  let area: number = 0;
  for (const [i, { bounds: a }] of result.leaves.entries()) {
    area += (a[1] - a[0]) * (a[3] - a[2]);
    for (const { bounds: b } of result.leaves.slice(i + 1))
      assert.ok(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2]);
  }
  assert.equal(area, 1);
});

test("splits a retained leaf at a global parameter and preserves its root identity", (): void => {
  const splits: NonNullable<Input["splits"]> = [{ leaf: "center", axis: 0, parameter: 1 / 2 }];
  const admitted = prepareRecoveryChartCollar({ knots, maxLeaves: 14, splits });
  assert.ok(admitted.success);
  const result = admitted.value;

  assert.equal(result.initialLeaves, 13);
  assert.equal(result.leaves.length, 14);
  assert.ok(result.leaves.every((leaf) => leaf.id !== "center"));
  assert.deepEqual(result.leaves.slice(-2), [
    { id: "center.0", root: "center", level: 1, bounds: [1 / 8, 1 / 2, 1 / 4, 7 / 8] },
    { id: "center.1", root: "center", level: 1, bounds: [1 / 2, 3 / 4, 1 / 4, 7 / 8] },
  ]);
  const invalid: [Input, RegExp, number | null][] = [
    [{ knots, maxLeaves: 12 }, /before leaf allocation/, null],
    [{ knots, maxLeaves: 13, splits }, /A collar split exceeds maxLeaves/, 13],
    [{ knots, maxLeaves: 15, splits: [...splits, ...splits] }, /missing or already split leaf/, 14],
    [{ knots, maxLeaves: 14, splits: [{ leaf: "center", axis: 0, parameter: 1 / 8 }] }, /representably inside/, 13],
  ];
  for (const [input, reason, leaves] of invalid) {
    const refused = prepareRecoveryChartCollar(input);
    assert.ok(!refused.success);
    assert.equal(refused.value?.leaves.length ?? null, leaves);
    assert.match(refused.errors[0]!.reason, reason);
  }
});

test("refuses non-unit or non-increasing side knots", (): void => {
  const invalid = [
    [[1 / 8, 1], /both unit-interval endpoints/],
    [[0, 1 / 2, 1 / 2, 1], /strictly increasing/],
  ] as const;
  for (const [bottom, reason] of invalid) {
    const result = prepareRecoveryChartCollar({
      knots: [bottom, knots[1], knots[2], knots[3]],
      maxLeaves: 20,
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.match(result.errors[0]!.reason, reason);
  }
});
