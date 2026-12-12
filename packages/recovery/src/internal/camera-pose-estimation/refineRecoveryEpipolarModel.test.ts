import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraResidualsScore,
  IAutoMovieRecoveryEpipolarModelRefinement,
  IAutoMovieRecoveryMapPose,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { refineRecoveryEpipolarModel } from "./refineRecoveryEpipolarModel";

describe("refineRecoveryEpipolarModel", (): void => {
  const fixture = createRecoveryMapNumericalFixture();
  const first: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[0]));
  const second: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[1]));
  const pose: IAutoMovieRecoveryMapPose = fixture.poses[1];

  function multiply(a: readonly number[], b: readonly number[]): number[] {
    return [0, 1, 2].flatMap((row: number): number[] =>
      [0, 1, 2].map((column: number): number => [0, 1, 2].reduce((sum: number, k: number): number => sum + a[3 * row + k] * b[3 * k + column], 0)),
    );
  }

  /** F = K2⁻ᵀ [t]× R K1⁻¹ for the generating relative pose. */
  function fundamental(): number[] {
    const [x, y, z]: readonly number[] = pose.translation;
    const cross: number[] = [0, -z, y, z, 0, -x, -y, x, 0];
    const inverse: readonly number[] = second.inverse;
    const transpose: number[] = [0, 1, 2].flatMap((row: number): number[] => [0, 1, 2].map((column: number): number => inverse[3 * column + row]));
    return multiply(multiply(transpose, multiply(cross, pose.rotation)), first.inverse);
  }

  function score(indices: number[]): IAutoMovieRecoveryCameraResidualsScore.IResult {
    return { indices, medianPx: 0, p90Px: 0 };
  }

  test("keeps the exact support and converges on the generating model", (): void => {
    const all: number[] = fixture.points.map((_: unknown, at: number): number => at);
    const result: IAutoMovieRecoveryEpipolarModelRefinement.IResult = refineRecoveryEpipolarModel(
      fundamental(),
      score(all),
      fixture.pixels[0],
      fixture.pixels[1],
      first,
      second,
      fixture.input.seedPolicy,
      fixture.input.seedBudget,
    );
    assert.deepEqual([result.converged, result.refusal, result.score.indices], [true, null, all]);
    assert.equal(result.fits.length, 1, "unchanged support ends after one refit");
    // The refined matrix is the generating one up to scale and sign.
    const expected: number[] = fundamental();
    const sign: number = Math.sign(result.matrix[8] * expected[8]);
    const a: number = Math.hypot(...result.matrix),
      b: number = Math.hypot(...expected);
    result.matrix.forEach((value: number, at: number): void =>
      assert.ok(Math.abs((sign * value) / a - expected[at] / b) <= 1e-8, `entry ${at}`),
    );
  });

  test("refuses support below eight pairs before refining", (): void => {
    const result: IAutoMovieRecoveryEpipolarModelRefinement.IResult = refineRecoveryEpipolarModel(
      fundamental(),
      score([0, 1, 2, 3, 4, 5, 6]),
      fixture.pixels[0],
      fixture.pixels[1],
      first,
      second,
      fixture.input.seedPolicy,
      fixture.input.seedBudget,
    );
    assert.deepEqual([result.converged, result.refusal, result.fits.length], [false, "insufficient-refined-support", 0]);
  });

  test("grows the support to every pair the refined model explains", (): void => {
    // Starting from twenty pairs, the refit admits all forty exact pairs and a
    // second refit confirms the unchanged support.
    const result: IAutoMovieRecoveryEpipolarModelRefinement.IResult = refineRecoveryEpipolarModel(
      fundamental(),
      score(fixture.points.slice(0, 20).map((_: unknown, at: number): number => at)),
      fixture.pixels[0],
      fixture.pixels[1],
      first,
      second,
      fixture.input.seedPolicy,
      fixture.input.seedBudget,
    );
    assert.deepEqual([result.converged, result.score.indices.length, result.fits.length], [true, 40, 2]);
  });
});
