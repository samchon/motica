import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartRefinementClosure } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { closeRecoveryChartRefinement } from "./closeRecoveryChartRefinement";

describe("closeRecoveryChartRefinement", (): void => {
  type Leaf = IAutoMovieRecoveryChartRefinementClosure.IInput["leaves"][number];
  type Layout = IAutoMovieRecoveryChartRefinementClosure.IResult;
  const root: Leaf = { id: "root", root: "root", level: 0, bounds: [0, 1, 0, 1] };

  test("splits the requested leaf at its phase into two children covering it", (): void => {
    const closed: Layout = requireRecoveryValue(closeRecoveryChartRefinement({ leaves: [root], request: { leaf: "root", axis: 0, parameter: 0.5 }, maxLeaves: 8 }));
    assert.equal(closed.leaves.length, 2);
    assert.deepEqual(closed.leaves.map((leaf): number[] => leaf.bounds).sort((a, b): number => a[0] - b[0]), [[0, 0.5, 0, 1], [0.5, 1, 0, 1]]);
    assert.ok(closed.leaves.every((leaf): boolean => leaf.level === 1 && leaf.root === "root"));
    assert.deepEqual(closed.splits, [{ leaf: "root", axis: 0, parameter: 0.5, reason: "requested" }]);
  });

  test("keeps a nested T-junction and closes a partially overlapping interface", (): void => {
    const west: Leaf = { id: "west", root: "root", level: 1, bounds: [0, 0.5, 0, 1] };
    const nested: Layout = requireRecoveryValue(closeRecoveryChartRefinement({
      leaves: [west, { id: "east", root: "root", level: 1, bounds: [0.5, 1, 0, 1] }],
      request: { leaf: "west", axis: 1, parameter: 0.5 },
      maxLeaves: 8,
    }));
    // West's halves nest inside east's whole edge, so no closure split is needed.
    assert.equal(nested.leaves.length, 3);
    assert.deepEqual(nested.splits.map((split) => split.reason), ["requested"]);
    const request: IAutoMovieRecoveryChartRefinementClosure.IInput = {
      leaves: [
        west,
        { id: "east-low", root: "root", level: 2, bounds: [0.5, 1, 0, 0.25] },
        { id: "east-high", root: "root", level: 2, bounds: [0.5, 1, 0.25, 1] },
      ],
      request: { leaf: "west", axis: 1, parameter: 0.5 },
      maxLeaves: 8,
    };
    const closed: Layout = requireRecoveryValue(closeRecoveryChartRefinement(request));
    // West [0, 1/2] overlaps east [1/4, 1] without nesting, so closure must split.
    assert.ok(closed.splits.some((split): boolean => split.reason === "interface-closure"));
    for (const left of closed.leaves)
      for (const right of closed.leaves)
        if (left.bounds[1] === 0.5 && right.bounds[0] === 0.5) {
          const [a, b, c, d] = [left.bounds[2], left.bounds[3], right.bounds[2], right.bounds[3]];
          assert.ok(b <= c || d <= a || (a <= c && d <= b) || (c <= a && b <= d), `${left.id} / ${right.id}`);
        }
    const area: number = closed.leaves.reduce((sum: number, leaf): number => sum + (leaf.bounds[1] - leaf.bounds[0]) * (leaf.bounds[3] - leaf.bounds[2]), 0);
    assert.equal(area, 1);
    const partial: ReturnType<typeof closeRecoveryChartRefinement> =
      closeRecoveryChartRefinement({ ...request, maxLeaves: 4 });
    assert.ok(!partial.success);
    assert.equal(partial.value, null);
    assert.equal(partial.errors[0]?.path, "$input.maxLeaves");
    assert.match(partial.errors[0]?.reason ?? "", /exceeds maxLeaves/u);
    assert.equal(request.leaves.length, 3);
  });

  test("refuses a split outside its leaf, an exhausted budget and a partition with a gap", (): void => {
    const cases: readonly [IAutoMovieRecoveryChartRefinementClosure.IInput, string, RegExp][] = [
      [{ leaves: [root], request: { leaf: "root", axis: 0, parameter: 1 }, maxLeaves: 8 }, "$input.request.parameter", /representably inside its leaf/u],
      [{ leaves: [root], request: { leaf: "root", axis: 0, parameter: 0.5 }, maxLeaves: 1 }, "$input.maxLeaves", /exceeds maxLeaves/u],
      [{ leaves: [{ ...root, bounds: [0, 0.5, 0, 1] }], request: { leaf: "root", axis: 0, parameter: 0.25 }, maxLeaves: 8 }, "$input.leaves", /reach every unit-square boundary/u],
    ];
    for (const [input, path, reason] of cases) {
      const result: ReturnType<typeof closeRecoveryChartRefinement> = closeRecoveryChartRefinement(input);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]?.path, path);
      assert.match(result.errors[0]?.reason ?? "", reason);
    }
  });
});
