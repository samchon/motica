import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraView,
  IAutoMovieRecoveryMapCurvatureBlocks,
  IAutoMovieRecoveryMapJointBlock,
  IAutoMovieRecoveryMapLandmark,
  IAutoMovieRecoveryMapMetricScales,
  IAutoMovieRecoveryMapObservation,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoveryMapState,
  IAutoMovieRecoveryUntiltedEstimate,
} from "@automovie/interface";

import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { createRecoveryCameraChart } from "../camera-calibration/createRecoveryCameraChart";
import { assembleRecoveryMapCurvature } from "./assembleRecoveryMapCurvature";
import { linearizeRecoveryFeasibleMap } from "./linearizeRecoveryFeasibleMap";

describe("assembleRecoveryMapCurvature", (): void => {
  function present<T>(value: T | null): T {
    assert.ok(value !== null);
    return value;
  }
  // Three generating cameras (11 columns) see six points at their exact
  // pixels: eighteen disk rows follow the objective row.
  const fixture = createRecoveryMapNumericalFixture();
  const intrinsics: number[][] = fixture.input.views.map((view: IAutoMovieRecoveryCameraView): number[] => requireRecoveryValue(createRecoveryCameraChart(view)).matrix);
  const policy = fixture.input.policy;
  const state: IAutoMovieRecoveryMapState = {
    poses: fixture.poses.map((pose: IAutoMovieRecoveryMapPose): IAutoMovieRecoveryMapPose => ({ rotation: pose.rotation.slice(), translation: [...pose.translation] })),
    landmarks: Array.from(
      { length: 6 },
      (_: unknown, id: number): IAutoMovieRecoveryMapLandmark => ({
        id,
        point: [...fixture.points[id]],
        observations: [0, 1, 2].map((viewIndex: number): IAutoMovieRecoveryMapObservation => ({ viewIndex, featureIndex: id, pixel: [...fixture.pixels[viewIndex][id]] })),
      }),
    ),
  };
  // At zero residual the robust weight is one, so the linearized rows are the
  // plain pixel Jacobians.
  const rows: IAutoMovieRecoveryMapJointBlock[] = linearizeRecoveryFeasibleMap(state, intrinsics, policy).blocks.map((block) => ({
    cameraRows: block.cameraRows.map((row) => row.slice()),
    pointRows: block.pointRows.map((row) => row.slice()),
    right: block.right.slice(),
  }));
  function scales(point: number = 1): IAutoMovieRecoveryMapMetricScales {
    return { cameraScales: new Array<number>(11).fill(1), pointScales: Array.from({ length: 6 }, (): number[] => [point, point, point]) };
  }
  function seed(selected: number[] = [], multipliers: number[] = []): IAutoMovieRecoveryUntiltedEstimate {
    return { width: 29, rowCount: 19, selected, multipliers };
  }
  function dot(left: readonly (readonly number[])[], right: readonly (readonly number[])[], a: number, b: number): number {
    return left.reduce((sum: number, row: readonly number[], at: number): number => sum + row[a] * right[at][b], 0);
  }
  function near(actual: number, expected: number, label: string): void {
    assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), `${label}: ${actual} against ${expected}`);
  }

  test("starts from damping alone without landmarks", (): void => {
    const empty: IAutoMovieRecoveryMapState = { poses: state.poses, landmarks: [] };
    const blocks: IAutoMovieRecoveryMapCurvatureBlocks | null = assembleRecoveryMapCurvature(
      empty,
      intrinsics,
      policy,
      { width: 11, rowCount: 1, selected: [], multipliers: [] },
      { cameraScales: new Array<number>(11).fill(1), pointScales: [] },
      0.5,
    );
    assert.deepEqual(blocks, {
      camera: Array.from({ length: 11 }, (_: unknown, axis: number): number[] =>
        Array.from({ length: 11 }, (_: unknown, other: number): number => (axis === other ? 0.5 : 0)),
      ),
      points: [],
    });
  });

  test("equals the Gauss-Newton upper triangle at the exact state", (): void => {
    const blocks: IAutoMovieRecoveryMapCurvatureBlocks = present(assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), scales(), 0));
    rows.forEach((block: IAutoMovieRecoveryMapJointBlock, point: number): void => {
      for (let axis: number = 0; axis < 3; axis++) {
        for (let other: number = axis; other < 3; other++)
          near(blocks.points[point][axis][other], dot(block.pointRows, block.pointRows, axis, other), `point ${point} ${axis}${other}`);
        for (let column: number = 0; column < 11; column++)
          near(blocks.points[point][axis][3 + column], dot(block.pointRows, block.cameraRows, axis, column), `coupling ${point} ${axis} ${column}`);
      }
    });
    for (let axis: number = 0; axis < 11; axis++)
      for (let other: number = axis; other < 11; other++)
        near(
          blocks.camera[axis][other],
          rows.reduce((sum: number, block: IAutoMovieRecoveryMapJointBlock): number => sum + dot(block.cameraRows, block.cameraRows, axis, other), 0),
          `camera ${axis}${other}`,
        );
  });

  test("adds 2 lambda / M^2 of a selected disk row's Jacobian product", (): void => {
    // Row 1 is the first landmark in view 0; lambda 2 with radius 2 adds one
    // more copy of its own product.
    const plain: IAutoMovieRecoveryMapCurvatureBlocks = present(assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), scales(), 0));
    const active: IAutoMovieRecoveryMapCurvatureBlocks = present(assembleRecoveryMapCurvature(state, intrinsics, policy, seed([1], [2]), scales(), 0));
    const own: number[][] = rows[0].pointRows.slice(0, 2);
    for (let axis: number = 0; axis < 3; axis++)
      for (let other: number = axis; other < 3; other++)
        near(active.points[0][axis][other] - plain.points[0][axis][other], dot(own, own, axis, other), `point ${axis}${other}`);
    assert.deepEqual(active.points.slice(1), plain.points.slice(1), "other landmarks are unchanged");
    assert.deepEqual(active.camera, plain.camera, "view 0 has no camera column");
  });

  test("divides each entry by the scales of its two columns", (): void => {
    const unit: IAutoMovieRecoveryMapCurvatureBlocks = present(assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), scales(), 0));
    const doubled: IAutoMovieRecoveryMapCurvatureBlocks = present(assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), scales(2), 0));
    for (let point: number = 0; point < 6; point++)
      for (let axis: number = 0; axis < 3; axis++) {
        for (let other: number = axis; other < 3; other++)
          near(doubled.points[point][axis][other] * 4, unit.points[point][axis][other], `point ${point} ${axis}${other}`);
        for (let column: number = 0; column < 11; column++)
          near(doubled.points[point][axis][3 + column] * 2, unit.points[point][axis][3 + column], `coupling ${point} ${axis} ${column}`);
      }
    assert.deepEqual(doubled.camera, unit.camera);
  });

  test("refuses a changed population or row identity", (): void => {
    assert.throws(
      () => assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), { ...scales(), cameraScales: new Array<number>(10).fill(1) }, 0),
      /matching current scales and original population required/u,
    );
    assert.throws(() => assembleRecoveryMapCurvature(state, intrinsics, policy, seed(), scales(), -1), /matching current scales/u);
    assert.throws(
      () => assembleRecoveryMapCurvature(state, intrinsics, policy, { ...seed(), rowCount: 18 }, scales(), 0),
      /unchanged original row identity required/u,
    );
    assert.throws(() => assembleRecoveryMapCurvature(state, intrinsics, policy, seed([20], [1]), scales(), 0), /unchanged original row identity required/u);
  });
});
