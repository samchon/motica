import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraPoseRefinement,
  IAutoMovieRecoveryMapPose,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { refineRecoveryCameraPose } from "./refineRecoveryCameraPose";

describe("refineRecoveryCameraPose", (): void => {
  // The first camera is the world frame and the second has a unit baseline,
  // so its pose is the relative pose itself.
  const fixture = createRecoveryMapNumericalFixture();
  const first: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[0]));
  const second: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[1]));
  const truth: IAutoMovieRecoveryMapPose = fixture.poses[1];
  const policy: IAutoMovieRecoveryCameraPoseRefinement.IPolicy = {
    lossScalePx: 1,
    minimumDesignRatio: 1e-8,
    maxIterations: 100,
    maxSweeps: 64,
  };

  function perturbed(): IAutoMovieRecoveryCameraPoseRefinement.IInitial {
    const c: number = Math.cos(0.01),
      s: number = Math.sin(0.01);
    const turn: number[] = [c, -s, 0, s, c, 0, 0, 0, 1];
    const rotation: number[] = [0, 1, 2].flatMap((row: number): number[] =>
      [0, 1, 2].map((column: number): number =>
        [0, 1, 2].reduce((sum: number, k: number): number => sum + turn[3 * row + k] * truth.rotation[3 * k + column], 0),
      ),
    );
    const moved: [number, number, number] = [truth.translation[0], truth.translation[1] + 0.05, truth.translation[2]];
    const norm: number = Math.hypot(...moved);
    return { rotation, translation: [moved[0] / norm, moved[1] / norm, moved[2] / norm] };
  }

  test("returns to the relative pose that generated exact pixels", (): void => {
    const refined: IAutoMovieRecoveryCameraPoseRefinement.IResult = refineRecoveryCameraPose(
      perturbed(),
      fixture.pixels[0],
      fixture.pixels[1],
      first,
      second,
      policy,
    );
    assert.equal(refined.converged, true, refined.termination);
    assert.ok(refined.finalCost < refined.initialCost && refined.finalCost <= 1e-12, `${refined.initialCost} -> ${refined.finalCost}`);
    assert.ok(
      refined.rotation.every((value: number, at: number): boolean => Math.abs(value - truth.rotation[at]) <= 1e-8) &&
        refined.translation.every((value: number, at: number): boolean => Math.abs(value - truth.translation[at]) <= 1e-8),
      "the generating relative pose",
    );
    assert.ok(Math.abs(Math.hypot(...refined.translation) - 1) <= 1e-12, "a unit baseline");
  });

  test("returns a fundamental matrix that every exact pair satisfies", (): void => {
    const refined: IAutoMovieRecoveryCameraPoseRefinement.IResult = refineRecoveryCameraPose(
      perturbed(),
      fixture.pixels[0],
      fixture.pixels[1],
      first,
      second,
      policy,
    );
    const f: number[] = refined.fundamental;
    const scale: number = Math.hypot(...f);
    for (let at: number = 0; at < fixture.points.length; at++) {
      const [u, v]: [number, number] = fixture.pixels[0][at];
      const [x, y]: [number, number] = fixture.pixels[1][at];
      const algebraic: number =
        x * (f[0] * u + f[1] * v + f[2]) + y * (f[3] * u + f[4] * v + f[5]) + (f[6] * u + f[7] * v + f[8]);
      assert.ok(Math.abs(algebraic / scale) <= 1e-6, `pair ${at}: ${algebraic / scale}`);
    }
  });

  test("refuses fewer than eight pairs, unpaired points and a nonpositive loss scale", (): void => {
    const run = (count: number, secondCount: number, loss: number): unknown =>
      refineRecoveryCameraPose(
        perturbed(),
        fixture.pixels[0].slice(0, count),
        fixture.pixels[1].slice(0, secondCount),
        first,
        second,
        { ...policy, lossScalePx: loss },
      );
    const cases: [number, number, number][] = [
      [7, 7, 1],
      [9, 8, 1],
      [9, 9, 0],
    ];
    for (const [count, secondCount, loss] of cases)
      assert.throws(() => run(count, secondCount, loss), /fixed paired subset and positive loss scale/u, `${count}, ${secondCount}, ${loss}`);
  });
});
