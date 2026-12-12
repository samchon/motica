import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartBoundaryNetwork } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartBoundary } from "./createRecoveryChartBoundary";
import { reconcileRecoveryChartBoundaryNetwork } from "./reconcileRecoveryChartBoundaryNetwork";

describe("reconcileRecoveryChartBoundaryNetwork", (): void => {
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
  /** Boundary identities each chart side uses. */
  function ids(chart: IAutoMovieRecoveryChartBoundaryNetwork.IResultChart): string[][] {
    return chart.boundaries.map((side): string[] => side.pieces.map((piece): string => piece.boundary.id));
  }

  test("binds the shared edge to one canonical boundary used by both charts", (): void => {
    const input = network();
    const result = requireRecoveryValue(reconcileRecoveryChartBoundaryNetwork(input));
    assert.equal(result.maximumPointChangeMm, 0);
    const [a, b] = result.charts;
    assert.ok(a !== undefined && b !== undefined);
    assert.deepEqual(ids(a)[1], ids(b)[3]);
    // Four sides per square, one of them shared.
    assert.equal(input.owner.size(), 7);
    assert.deepEqual(a.triangles, [[0, 1, 2], [0, 2, 3]]);
  });

  test("refuses a chart whose physical keys do not align with its points", (): void => {
    const result = reconcileRecoveryChartBoundaryNetwork(network([{ ...left, physicalKeys: ["a", "b"] }]));
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.equal(result.errors[0]?.path, "$input.charts[0]");
    assert.match(result.errors[0]!.reason, /aligned points, keys, triangles and four sides/u);
  });
});
