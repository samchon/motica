import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryEpipolarConsensusFitting,
} from "@automovie/interface";

import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { fitRecoveryEpipolarConsensus } from "./fitRecoveryEpipolarConsensus";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("fitRecoveryEpipolarConsensus", (): void => {
  const fixture = createRecoveryMapNumericalFixture();
  const first: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[0]));
  const second: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[1]));

  function fit(firstPoints: [number, number][], secondPoints: [number, number][]): IAutoMovieRecoveryEpipolarConsensusFitting.IResult {
    return requireRecoveryValue(fitRecoveryEpipolarConsensus(
      firstPoints,
      secondPoints,
      first,
      second,
      fixture.input.seedPolicy,
      fixture.input.seedBudget,
      (): undefined => undefined,
    ));
  }

  /** The algebraic epipolar residual x2ᵀ F x1 of one pair, for a unit-norm F. */
  function residual(f: readonly number[], a: readonly [number, number], b: readonly [number, number]): number {
    const scale: number = Math.hypot(...f);
    return (
      (b[0] * (f[0] * a[0] + f[1] * a[1] + f[2]) + b[1] * (f[3] * a[0] + f[4] * a[1] + f[5]) + (f[6] * a[0] + f[7] * a[1] + f[8])) /
      scale
    );
  }

  test("supports every exact pair with a matrix every pair satisfies", (): void => {
    const result: IAutoMovieRecoveryEpipolarConsensusFitting.IResult = fit(fixture.pixels[0], fixture.pixels[1]);
    const matrix = result.matrix;
    assert.ok(matrix !== null, "a supported model");
    assert.deepEqual(result.score.indices, fixture.points.map((_: unknown, at: number): number => at));
    fixture.pixels[0].forEach((pixel: [number, number], at: number): void =>
      assert.ok(Math.abs(residual(matrix, pixel, fixture.pixels[1][at])) <= 1e-6, `pair ${at}`),
    );
    assert.ok(result.trials <= fixture.input.seedBudget.maxRansacTrials, "bounded trials");
  });

  test("excludes pairs moved off their epipolar lines", (): void => {
    // Moving five second-view pixels 30 px across the near-horizontal epipolar
    // lines puts them far outside the 2 px Sampson gate.
    const moved: [number, number][] = fixture.pixels[1].map(
      (pixel: [number, number], at: number): [number, number] => (at < 5 ? [pixel[0], pixel[1] + 30] : pixel),
    );
    const result: IAutoMovieRecoveryEpipolarConsensusFitting.IResult = fit(fixture.pixels[0], moved);
    assert.deepEqual(result.score.indices, fixture.points.slice(5).map((_: unknown, at: number): number => at + 5));
  });

  test("refuses fewer than eight pairs and unpaired points", (): void => {
    assert.throws(() => fit(fixture.pixels[0].slice(0, 7), fixture.pixels[1].slice(0, 7)), /at least eight tentative pairs/u);
    assert.throws(() => fit(fixture.pixels[0], fixture.pixels[1].slice(1)), /at least eight tentative pairs/u);
  });
});
