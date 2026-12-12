import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartBoundaryNetwork } from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryChartBoundary } from "./createRecoveryChartBoundary";
import { augmentRecoveryChartBoundaryNetwork } from "./augmentRecoveryChartBoundaryNetwork";
import { bindRecoveryChartBoundaryNetwork } from "./bindRecoveryChartBoundaryNetwork";
import { createRecoveryChartBoundaryNetworkRegistry } from "./createRecoveryChartBoundaryNetworkRegistry";

describe("bindRecoveryChartBoundaryNetwork", (): void => {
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

  test("cuts boundary arcs at corners where the bordering charts change", (): void => {
    const input = network();
    const context = requireRecoveryValue(createRecoveryChartBoundaryNetworkRegistry(input));
    context.maximumPointChange = requireRecoveryValue(augmentRecoveryChartBoundaryNetwork(input, context));
    const result = requireRecoveryValue(bindRecoveryChartBoundaryNetwork(input, context));
    // b and c join an edge bordering both charts to one bordering only one.
    assert.ok(context.canonicalBreaks.has("b") && context.canonicalBreaks.has("c"));
    assert.deepEqual(ids(result.charts[0])[1], ids(result.charts[1])[3]);
    assert.equal(new Set(ids(result.charts[0]).flat()).size, 4);
  });

  test("keeps a lone chart's four sides as four boundaries", (): void => {
    const input = network([left]);
    const context = requireRecoveryValue(createRecoveryChartBoundaryNetworkRegistry(input));
    const result = requireRecoveryValue(bindRecoveryChartBoundaryNetwork(input, context));
    assert.equal(new Set(ids(result.charts[0]).flat()).size, 4);
    assert.equal(input.owner.size(), 4);
  });
});
