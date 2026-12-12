import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryChartBatch } from "@automovie/interface";

import { createRecoveryChartBoundary } from "../chart-boundaries/createRecoveryChartBoundary";
import { assembleRecoveryChartBatch } from "./assembleRecoveryChartBatch";

describe("assembleRecoveryChartBatch", (): void => {
  test("distinguishes network refusal, local fit refusal and fitted charts", (): void => {
    const square: IAutoMovieRecoveryChartBatch.IInput["charts"][number] = {
      name: "planar-disk",
      verticesMm: [
        [0, 0, 0],
        [4, 0, 0],
        [4, 4, 0],
        [0, 4, 0],
      ],
      triangles: [
        [0, 1, 2],
        [0, 2, 3],
      ],
      physicalKeys: ["a", "b", "c", "d"],
      sides: [
        [0, 1],
        [1, 2],
        [3, 2],
        [0, 3],
      ],
      insertions: [],
    };
    const policy: IAutoMovieRecoveryChartBatch.IInput["fit"] = {
      toleranceMm: 0.01,
      maxSpans: 16,
      cornerDegrees: 45,
      maxPatches: 64,
      maxIterations: 1000,
    };
    function run(
      charts: IAutoMovieRecoveryChartBatch.IInput["charts"],
      fit: IAutoMovieRecoveryChartBatch.IInput["fit"] = policy,
    ): IAutoMovieRecoveryChartBatch.IResult[] {
      return [
        ...assembleRecoveryChartBatch({
          charts,
          fit,
          owner: createRecoveryChartBoundary(policy),
        }),
      ];
    }
    const [valid] = run([square]);
    const [fitRefused] = run([square], { ...policy, maxPatches: 0 });
    const [networkRefused, independent] = run([
      { ...square, name: "missing-keys", physicalKeys: ["a", "b"] },
      square,
    ]);
    assert.deepStrictEqual(
      [valid, fitRefused, networkRefused, independent].map(
        (
          result: IAutoMovieRecoveryChartBatch.IResult | undefined,
        ): string | undefined => result?.value.type,
      ),
      ["fitted", "chart-fit-refused", "boundary-network-refused", "fitted"],
      "geometric and admission witnesses reach distinct states",
    );
    assert.equal(
      valid?.success === true &&
        valid.value.sharedBoundaryQualified &&
        valid.value.fit !== null &&
        valid.value.fit.patches.length > 0 &&
        nclose(valid.value.fit.areaObservation.sourceAreaMm2 ?? NaN, 16),
      true,
      "a fitted planar chart reports measured area and successful network work",
    );
    assert.equal(
      fitRefused?.success === false &&
        fitRefused.value.type === "chart-fit-refused" &&
        fitRefused.value.chart?.name === square.name &&
        fitRefused.value.fit === null &&
        fitRefused.value.sharedBoundaryQualified &&
        fitRefused.errors[0]?.kind === "admission" &&
        fitRefused.errors[0].path === "$input.maxPatches" &&
        fitRefused.errors[0].reason === "Four side knot arrays and a positive safe leaf budget are required",
      true,
      "local fit refusal keeps the network's chart and its independent qualification",
    );
    assert.equal(
      networkRefused?.success === false &&
        networkRefused.value.type === "boundary-network-refused" &&
        networkRefused.value.chart === null &&
        networkRefused.value.fit === null &&
        networkRefused.value.networkMaximumPointChangeMm === null &&
        !networkRefused.value.sharedBoundaryQualified &&
        networkRefused.errors[0]?.kind === "admission" &&
        networkRefused.errors[0].path === "$input.charts[0]" &&
        networkRefused.errors[0].reason.includes("aligned points, keys") &&
        independent?.success === true &&
        !independent.value.sharedBoundaryQualified &&
        independent.value.fit !== null &&
        independent.value.fit.patches.length > 0,
      true,
      "network refusal and an independently fitted sibling preserve their evidence",
    );
  });
});
