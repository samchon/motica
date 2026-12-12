import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryResectionRefinement,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { refineRecoveryResection } from "./refineRecoveryResection";

describe("refineRecoveryResection", (): void => {
  const fixture = createRecoveryMapNumericalFixture();
  const chart: IAutoMovieRecoveryCameraChartCreation.IResult = requireRecoveryValue(createRecoveryCameraChart(fixture.input.views[2]));
  const truth: IAutoMovieRecoveryMapPose = fixture.poses[2];

  /** The true pose turned 0.01 rad about y and shifted 2 cm along x. */
  function perturbed(): IAutoMovieRecoveryMapPose {
    const c: number = Math.cos(0.01),
      s: number = Math.sin(0.01);
    const turn: number[] = [c, 0, s, 0, 1, 0, -s, 0, c];
    const rotation: number[] = [0, 1, 2].flatMap((row: number): number[] =>
      [0, 1, 2].map((column: number): number =>
        [0, 1, 2].reduce((sum: number, k: number): number => sum + turn[3 * row + k] * truth.rotation[3 * k + column], 0),
      ),
    );
    return { rotation, translation: [truth.translation[0] + 0.02, truth.translation[1], truth.translation[2]] };
  }

  test("returns to the pose that generated exact pixels", (): void => {
    let checkpoints: number = 0;
    const refined: IAutoMovieRecoveryResectionRefinement.IResult = refineRecoveryResection(
      perturbed(),
      fixture.points,
      fixture.pixels[2],
      chart.matrix,
      fixture.input.policy,
      fixture.input.budget,
      (): void => {
        checkpoints++;
      },
    );
    assert.equal(refined.converged, true, refined.termination);
    assert.ok(refined.finalCost < refined.initialCost && refined.finalCost <= 1e-12, `${refined.initialCost} -> ${refined.finalCost}`);
    assert.ok(
      refined.pose.rotation.every((value: number, at: number): boolean => Math.abs(value - truth.rotation[at]) <= 1e-8) &&
        refined.pose.translation.every((value: number, at: number): boolean => Math.abs(value - truth.translation[at]) <= 1e-8),
      "the generating pose",
    );
    assert.ok(refined.acceptedSteps >= 1 && refined.acceptedSteps <= refined.iterations, "accepted steps");
    assert.ok(checkpoints >= refined.iterations, "one checkpoint per iteration");
  });

  test("keeps an exact initial pose", (): void => {
    const refined: IAutoMovieRecoveryResectionRefinement.IResult = refineRecoveryResection(
      truth,
      fixture.points,
      fixture.pixels[2],
      chart.matrix,
      fixture.input.policy,
      fixture.input.budget,
      (): void => {},
    );
    assert.equal(refined.converged, true);
    assert.equal(refined.acceptedSteps, 0);
    assert.ok(refined.initialCost <= 1e-12, `${refined.initialCost}`);
  });

  test("refuses a short or unpaired population, an unbounded design and a landmark behind the camera", (): void => {
    const run = (points: [number, number, number][], pixels: [number, number][], pose: IAutoMovieRecoveryMapPose, entries: number): unknown =>
      refineRecoveryResection(pose, points, pixels, chart.matrix, fixture.input.policy, { ...fixture.input.budget, maxLinearEntries: entries }, (): void => {});
    assert.throws(() => run(fixture.points.slice(0, 5), fixture.pixels[2].slice(0, 5), truth, 12000), /bounded fixed observation population/u);
    assert.throws(() => run(fixture.points, fixture.pixels[2].slice(0, 39), truth, 12000), /bounded fixed observation population/u);
    // Forty observations need (2 * 40 + 6) * 6 = 516 entries.
    assert.throws(() => run(fixture.points, fixture.pixels[2], truth, 515), /bounded fixed observation population/u);
    const behind: IAutoMovieRecoveryMapPose = { ...truth, translation: [truth.translation[0], truth.translation[1], -40] };
    assert.throws(() => run(fixture.points, fixture.pixels[2], behind, 12000), /initial nonpositive landmark depth/u);
  });
});
