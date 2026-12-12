import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraView,
  IAutoMovieRecoveryMapJointResult,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { refineRecoveryCameraMap } from "./refineRecoveryCameraMap";

describe("refineRecoveryCameraMap", (): void => {
  // Three generating cameras in the unit-baseline gauge see six points at their
  // exact pixels: 18 observations over 11 camera columns.
  const fixture = createRecoveryMapNumericalFixture();
  const intrinsics: number[][] = fixture.input.views.map((view: IAutoMovieRecoveryCameraView): number[] => requireRecoveryValue(createRecoveryCameraChart(view)).matrix);
  const { policy, budget } = fixture.input;
  function landmarks(offset: number = 0, count: number = 6): IAutoMovieRecoveryMapLandmark[] {
    return Array.from(
      { length: count },
      (_: unknown, id: number): IAutoMovieRecoveryMapLandmark => ({
        id,
        point: [fixture.points[id][0] + offset, fixture.points[id][1] - offset, fixture.points[id][2] + offset],
        observations: [0, 1, 2].map((viewIndex: number): IAutoMovieRecoveryMapObservation => ({ viewIndex, featureIndex: id, pixel: [...fixture.pixels[viewIndex][id]] })),
      }),
    );
  }
  function near(actual: readonly number[], expected: readonly number[], tolerance: number): boolean {
    return actual.every((value: number, at: number): boolean => Math.abs(value - expected[at]) <= tolerance);
  }

  test("stops on the gradient at the exact state after charging one sweep", (): void => {
    let charged: number = 0,
      checkpoints: number = 0;
    const fit: ReturnType<typeof refineRecoveryCameraMap> = refineRecoveryCameraMap(
      fixture.poses,
      landmarks(),
      intrinsics,
      policy,
      budget,
      (): undefined => {
        checkpoints++;
      },
      (work: number): undefined => {
        charged += work;
      },
    );
    assert.ok(fit.success);
    const result: IAutoMovieRecoveryMapJointResult = fit.value;
    assert.deepEqual(
      [result.report.termination, result.report.converged, result.report.iterations, result.report.acceptedSteps, result.report.observationCount],
      ["gradient", true, 0, 0, 18],
    );
    // The evaluation charge 2 * 18 * (11 + 4) + 512 = 1052 and one sweep:
    // 4 * 42 * 121 + 4 * 64 * 1331 + 54 * 64 * 24 = 444008.
    assert.deepEqual([charged, checkpoints], [1052 + 444008, 1]);
  });

  test("returns perturbed landmarks to their generating points", (): void => {
    // Six points leave a nearly flat valley in depth, so all forty condition it.
    // The cost rule stops once a step gains at most 1e-8 of the unit cost floor,
    // which leaves the weakly observed depth within 0.1 mm of the 5 mm offset.
    const fit: ReturnType<typeof refineRecoveryCameraMap> = refineRecoveryCameraMap(fixture.poses, landmarks(0.005, 40), intrinsics, policy, budget, (): undefined => undefined);
    assert.ok(fit.success);
    const result: IAutoMovieRecoveryMapJointResult = fit.value;
    assert.equal(result.report.converged, true, result.report.termination);
    assert.ok(result.report.finalSquaredError <= 1e-8 * result.report.initialSquaredError, `${result.report.finalSquaredError}`);
    result.landmarks.forEach((landmark: IAutoMovieRecoveryMapLandmark): void =>
      assert.ok(
        near(landmark.point, fixture.points[landmark.id], 1e-4),
        `point ${landmark.id} off by ${landmark.point.map((value: number, axis: number): number => value - fixture.points[landmark.id][axis])} after ${result.report.termination} in ${result.report.iterations} with squared error ${result.report.finalSquaredError}`,
      ),
    );
    result.poses.forEach((pose: IAutoMovieRecoveryMapPose, at: number): void =>
      assert.ok(near(pose.rotation, fixture.poses[at].rotation, 1e-5) && near(pose.translation, fixture.poses[at].translation, 1e-4), `camera ${at}`),
    );
    assert.ok(
      result.poses[0].rotation.every((value: number, at: number): boolean => value === fixture.poses[0].rotation[at]),
      "the first camera stays the gauge",
    );
  });

  test("refuses a broken gauge, sparse population and a budget overrun", (): void => {
    const moved: IAutoMovieRecoveryMapPose[] = [{ ...fixture.poses[0], translation: [0, 0, 1] }, ...fixture.poses.slice(1)];
    assert.throws(() => refineRecoveryCameraMap(moved, landmarks(), intrinsics, policy, budget, (): undefined => undefined), /identity first-camera gauge required/u);
    assert.throws(
      () => refineRecoveryCameraMap(fixture.poses, landmarks(0, 5), intrinsics, policy, budget, (): undefined => undefined),
      /at least two cameras and bounded landmarks required/u,
    );
    const single: IAutoMovieRecoveryMapLandmark[] = landmarks().map((landmark, at) => (at === 0 ? { ...landmark, observations: landmark.observations.slice(0, 1) } : landmark));
    assert.throws(
      () => refineRecoveryCameraMap(fixture.poses, single, intrinsics, policy, budget, (): undefined => undefined),
      /distinct registered observations required per landmark/u,
    );
    assert.throws(
      () => refineRecoveryCameraMap(fixture.poses, landmarks(), intrinsics, policy, { ...budget, maxObservations: 17 }, (): undefined => undefined),
      /joint observation budget exceeded/u,
    );
  });
});
