import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraView,
  IAutoMovieRecoveryFeasibleMapLinearization,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapState,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { linearizeRecoveryFeasibleMap } from "./linearizeRecoveryFeasibleMap";

describe("linearizeRecoveryFeasibleMap", (): void => {
  // Three generating cameras (width 6 * 3 - 7 = 11) see six points at their
  // exact pixels, so the state has width 11 + 18 = 29 and eighteen disks.
  const fixture = createRecoveryMapNumericalFixture();
  const intrinsics: number[][] = fixture.input.views.map((view: IAutoMovieRecoveryCameraView): number[] => requireRecoveryValue(createRecoveryCameraChart(view)).matrix);
  const policy = fixture.input.policy;
  function state(shift: number = 0, depth: number = 0): IAutoMovieRecoveryMapState {
    return {
      poses: fixture.poses.map((pose: IAutoMovieRecoveryMapPose): IAutoMovieRecoveryMapPose => ({ rotation: pose.rotation.slice(), translation: [...pose.translation] })),
      landmarks: Array.from(
        { length: 6 },
        (_: unknown, id: number): IAutoMovieRecoveryMapLandmark => ({
          id,
          point: id === 0 && depth !== 0 ? [0, 0, depth] : [...fixture.points[id]],
          observations: [0, 1, 2].map((viewIndex: number): IAutoMovieRecoveryMapObservation => {
            const pixel: [number, number] = fixture.pixels[viewIndex][id];
            return { viewIndex, featureIndex: id, pixel: id === 0 && viewIndex === 0 ? [pixel[0] + shift, pixel[1]] : [...pixel] };
          }),
        }),
      ),
    };
  }

  test("lays out a zero gradient row and full disks at the exact state", (): void => {
    const result: IAutoMovieRecoveryFeasibleMapLinearization = linearizeRecoveryFeasibleMap(state(), intrinsics, policy);
    assert.equal(result.rows.length, 19);
    assert.deepEqual(result.rows[0].indices, Array.from({ length: 29 }, (_: unknown, at: number): number => at));
    assert.ok(result.rows[0].values.every((value: number): boolean => Math.abs(value) <= 1e-9), "zero gradient");
    // View 0 has no camera column, view 1 the five seed columns and view 2 the
    // six columns after them.
    assert.deepEqual(
      result.rows.slice(1, 4).map((row) => row.indices),
      [
        [11, 12, 13],
        [0, 1, 2, 3, 4, 11, 12, 13],
        [5, 6, 7, 8, 9, 10, 11, 12, 13],
      ],
    );
    for (const row of result.rows.slice(1)) assert.ok(Math.abs(row.offset - 1) <= 1e-18, `offset ${row.offset}`);
    assert.ok(
      result.blocks.every((block) => block.right.length === 6 && block.right.every((value: number): boolean => Math.abs(value) <= 1e-9)),
      "zero right sides",
    );
  });

  test("ties a one-pixel residual to its disk offset, robust weight and gradient", (): void => {
    // The model pixel sits 1 px left of the shifted observation: the disk of
    // radius 2 keeps 1 - (1 / 2)^2, and the unit loss scale weighs the rows by
    // 2^(-1/4).
    const result: IAutoMovieRecoveryFeasibleMapLinearization = linearizeRecoveryFeasibleMap(state(1), intrinsics, policy);
    const disk = result.rows[1];
    assert.ok(Math.abs(disk.offset - 0.75) <= 1e-12, `${disk.offset}`);
    const weight: number = 2 ** -0.25;
    const block = result.blocks[0];
    assert.ok(Math.abs(block.right[0] - weight) <= 1e-12, `${block.right[0]}`);
    // The x pixel derivative J gives the disk values 2 (-1) J / 4 and the
    // gradient (-1) J / sqrt(2) on the point columns.
    for (let axis: number = 0; axis < 3; axis++) {
      const derivative: number = block.pointRows[0][axis] / weight;
      assert.ok(Math.abs(disk.values[axis] + derivative / 2) <= 1e-9 * Math.max(1, Math.abs(derivative)), `disk ${axis}`);
      assert.ok(
        Math.abs(result.rows[0].values[11 + axis] + derivative / Math.SQRT2) <= 1e-9 * Math.max(1, Math.abs(derivative)),
        `gradient ${axis}`,
      );
    }
  });

  test("refuses an infeasible disk and a nonpositive model depth", (): void => {
    assert.throws(() => linearizeRecoveryFeasibleMap(state(3), intrinsics, policy), /feasible pixel disk required/u);
    assert.throws(() => linearizeRecoveryFeasibleMap(state(0, -1), intrinsics, policy), /nonpositive model depth/u);
  });
});
