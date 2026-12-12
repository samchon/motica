import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryResectionConsensus,
} from "@automovie/interface";

import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { fitRecoveryResectionConsensus } from "./fitRecoveryResectionConsensus";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("fitRecoveryResectionConsensus", (): void => {
  const fixture = createRecoveryMapNumericalFixture();
  const chart: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[2]));
  const truth: IAutoMovieRecoveryMapPose = fixture.poses[2];

  function fit(pixels: [number, number][]): IAutoMovieRecoveryResectionConsensus {
    return requireRecoveryValue(fitRecoveryResectionConsensus(
      fixture.points,
      pixels,
      chart.matrix,
      chart.inverse,
      fixture.input.policy,
      fixture.input.budget,
      (): undefined => undefined,
    ));
  }

  function near(pose: IAutoMovieRecoveryMapPose | null): boolean {
    return (
      pose !== null &&
      pose.rotation.every((value: number, at: number): boolean => Math.abs(value - truth.rotation[at]) <= 1e-8) &&
      pose.translation.every((value: number, at: number): boolean => Math.abs(value - truth.translation[at]) <= 1e-8)
    );
  }

  test("registers the generating pose with every exact observation", (): void => {
    const result: IAutoMovieRecoveryResectionConsensus = fit(fixture.pixels[2]);
    assert.ok(near(result.pose), JSON.stringify(result.pose));
    assert.deepEqual(result.indices, fixture.points.map((_: unknown, at: number): number => at));
    assert.equal(result.stable, true);
    assert.ok(result.trials >= fixture.input.budget.minimumResectionTrials && result.trials <= fixture.input.budget.maxResectionTrials, "trials");
  });

  test("excludes observations displaced beyond the reprojection gate", (): void => {
    // Five pixels moved 40 px, twenty times the 2 px gate.
    const pixels: [number, number][] = fixture.pixels[2].map(
      (pixel: [number, number], at: number): [number, number] => (at < 5 ? [pixel[0] + 40, pixel[1]] : pixel),
    );
    const result: IAutoMovieRecoveryResectionConsensus = fit(pixels);
    assert.ok(near(result.pose), JSON.stringify(result.pose));
    assert.deepEqual(result.indices, fixture.points.slice(5).map((_: unknown, at: number): number => at + 5));
  });

  test("reports each proposal and checkpoint it spends", (): void => {
    let proposals: number = 0,
      checkpoints: number = 0;
    const result: IAutoMovieRecoveryResectionConsensus = requireRecoveryValue(fitRecoveryResectionConsensus(
      fixture.points,
      fixture.pixels[2],
      chart.matrix,
      chart.inverse,
      fixture.input.policy,
      fixture.input.budget,
      (): undefined => {
        checkpoints++;
      },
      (): undefined => {
        proposals++;
      },
    ));
    assert.equal(proposals, result.trials, "one proposal per trial");
    assert.ok(checkpoints >= result.trials, "at least one checkpoint per trial");
  });

  test("refuses an unpaired population", (): void => {
    assert.throws(() => fit(fixture.pixels[2].slice(1)), /paired resection population/u);
  });
});
