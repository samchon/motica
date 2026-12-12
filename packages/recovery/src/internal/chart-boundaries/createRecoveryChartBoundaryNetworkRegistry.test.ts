import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartBoundaryNetwork } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartBoundary } from "./createRecoveryChartBoundary";
import { createRecoveryChartBoundaryNetworkRegistry } from "./createRecoveryChartBoundaryNetworkRegistry";

describe("createRecoveryChartBoundaryNetworkRegistry", (): void => {
  // Two 4 mm squares sharing the physical edge b-c, each split into two triangles.
  const left: IAutoMovieRecoveryChartBoundaryNetwork.IInputChart = {
    name: "left",
    verticesMm: [[0, 0, 0], [4, 0, 0], [4, 4, 0], [0, 4, 0]],
    triangles: [[0, 1, 2], [0, 2, 3]],
    physicalKeys: ["a", "b", "c", "d"],
    sides: [[0, 1], [1, 2], [3, 2], [0, 3]],
    insertions: [],
  };
  const right: IAutoMovieRecoveryChartBoundaryNetwork.IInputChart = {
    name: "right",
    verticesMm: [[4, 0, 0], [8, 0, 0], [8, 4, 0], [4, 4, 0]],
    triangles: [[0, 1, 2], [0, 2, 3]],
    physicalKeys: ["b", "e", "f", "c"],
    sides: [[0, 1], [1, 2], [3, 2], [0, 3]],
    insertions: [],
  };
  function network(charts: IAutoMovieRecoveryChartBoundaryNetwork.IInputChart[] = [left, right]): IAutoMovieRecoveryChartBoundaryNetwork.IInput {
    return { charts, owner: createRecoveryChartBoundary({ toleranceMm: 0.01, maxSpans: 16, cornerDegrees: 45 }) };
  }

  test("registers each physical key once with its observed point", (): void => {
    const context = requireRecoveryValue(createRecoveryChartBoundaryNetworkRegistry(network()));
    assert.deepEqual([...context.points.keys()].sort(), ["a", "b", "c", "d", "e", "f"]);
    assert.deepEqual(context.points.get("c"), [4, 4, 0]);
    assert.equal(context.maximumPointChange, 0);
    assert.equal(context.pair("c", "b"), context.pair("b", "c"));
  });

  test("refuses a key observed at two points, an unnamed key and a reversed side path", (): void => {
    const moved: IAutoMovieRecoveryChartBoundaryNetwork.IInputChart = { ...right, verticesMm: [[4, 0, 0], [8, 0, 0], [8, 4, 0], [4, 5, 0]] };
    const cases: [IAutoMovieRecoveryChartBoundaryNetwork.IInputChart[], RegExp][] = [
      [[left, moved], /conflicting points/u],
      [[{ ...left, physicalKeys: ["a", "", "c", "d"] }], /must be named/u],
      [[{ ...left, sides: [[0, 1], [1, 2], [3, 2], [0, 9]] }], /ordered point path/u],
    ];
    for (const [charts, reason] of cases) {
      const result = createRecoveryChartBoundaryNetworkRegistry(network(charts));
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.match(result.errors[0]!.reason, reason);
    }
  });
});
