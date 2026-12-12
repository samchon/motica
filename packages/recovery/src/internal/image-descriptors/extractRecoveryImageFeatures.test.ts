import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraBudget,
  IAutoMovieRecoveryCameraPolicy,
  IAutoMovieRecoveryCameraView,
  IAutoMovieRecoveryImageFeaturesExtraction,
} from "@automovie/interface";

import { extractRecoveryImageFeatures } from "./extractRecoveryImageFeatures";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("extractRecoveryImageFeatures", (): void => {
  const policy: IAutoMovieRecoveryCameraPolicy = {
    family: "harris-gradient-calibrated-eight-point",
    minimumCornerResponse: 1,
    suppressionRobustness: 0.9,
    descriptorDistanceRatio: 0.8,
    maximumSampsonErrorPx: 1,
    samplingConfidence: 0.99,
    samplingSeed: 1,
    minimumInliers: 8,
    minimumInlierFraction: 0.5,
    maximumMedianErrorPx: 1,
    maximumP90ErrorPx: 2,
    minimumPositiveDepthFraction: 0.9,
    minimumParallaxRadians: 0.01,
    maximumHomographyOverlapFraction: 0.9,
    maximumHomographyTransferPx: 1,
    minimumDesignSingularRatio: 1e-6,
    refinementLossScalePx: 1,
  };
  const budget: IAutoMovieRecoveryCameraBudget = {
    maxPixels: 96 * 96,
    maxCandidates: 256,
    maxFeatures: 64,
    maxPyramidLevels: 1,
    maxDescriptorPairs: 1,
    maxRansacTrials: 1,
    minimumRansacTrials: 1,
    maxLocalRefinements: 1,
    maxRefinementIterations: 1,
    maxSingularSweeps: 1,
  };

  test("finds no corner in a uniform chart", (): void => {
    const result: IAutoMovieRecoveryImageFeaturesExtraction.IResult =
      requireRecoveryValue(extractRecoveryImageFeatures(square(96, -1, 0), policy, budget));
    assert.equal(result.rawCorners, 0);
    assert.deepEqual(result.points, []);
  });

  test("places a unit-norm feature at each corner of a bright square", (): void => {
    const result: IAutoMovieRecoveryImageFeaturesExtraction.IResult =
      requireRecoveryValue(extractRecoveryImageFeatures(square(96, 36, 24), policy, budget));
    // Straight edges have a rank-one structure tensor, so only corners respond.
    for (const corner of [[36, 36], [59, 36], [36, 59], [59, 59]])
      assert.ok(
        result.points.some((p) => Math.hypot(p.point[0] - corner[0], p.point[1] - corner[1]) <= 2),
        `corner ${corner.join(",")}`,
      );
    for (const p of result.points) {
      assert.equal(p.scale, 1);
      assert.ok(Math.abs(Math.hypot(...p.descriptor) - 1) < 1e-12);
    }
    assert.equal(result.selectedBeforeDescriptor, result.points.length + result.zeroDescriptors + result.invalidSupportDescriptors);
  });

  test("moves every feature with an interior translation of the chart", (): void => {
    const base: IAutoMovieRecoveryImageFeaturesExtraction.IResult =
      requireRecoveryValue(extractRecoveryImageFeatures(square(96, 36, 24), policy, budget));
    const moved: IAutoMovieRecoveryImageFeaturesExtraction.IResult =
      requireRecoveryValue(extractRecoveryImageFeatures(square(96, 38, 24, 1), policy, budget));
    assert.equal(moved.points.length, base.points.length);
    assert.ok(base.points.length > 0);
    for (const p of base.points) {
      const q = moved.points.find((r) => Math.hypot(r.point[0] - p.point[0] - 2, r.point[1] - p.point[1] - 1) < 1e-9);
      assert.ok(q !== undefined, `feature at ${p.point.join(",")}`);
      assert.ok(Math.abs(q.orientationRadians - p.orientationRadians) < 1e-9);
      assert.ok(Math.abs(q.response - p.response) <= 1e-9 * p.response);
      p.descriptor.forEach((x: number, k: number): void => assert.ok(Math.abs(q.descriptor[k] - x) < 1e-9));
    }
  });

  test("bounds selected features and refuses an exhausted candidate budget", (): void => {
    const bounded: IAutoMovieRecoveryImageFeaturesExtraction.IResult =
      requireRecoveryValue(extractRecoveryImageFeatures(square(96, 36, 24), policy, { ...budget, maxFeatures: 1 }));
    assert.equal(bounded.selectedBeforeDescriptor, 1);
    const limited: ReturnType<typeof extractRecoveryImageFeatures> = extractRecoveryImageFeatures(
      square(96, 36, 24), policy, { ...budget, maxCandidates: 0 },
    );
    assert.ok(!limited.success);
    assert.equal(limited.value, null);
    assert.equal(limited.errors[0]?.path, "$input.budget.maxCandidates");
    assert.deepEqual(limited.errors[0]?.value, { required: 1, limit: 0 });
    assert.match(limited.errors[0]!.reason, /valid candidate budget exhausted/u);
  });

  /** A black `size` chart with a white `side` square whose top-left pixel is (`x`, `x + dy - 2`). */
  function square(size: number, x: number, side: number, dy: number = 2): IAutoMovieRecoveryCameraView {
    const rgb8: Uint8Array = new Uint8Array(3 * size * size);
    const y: number = x + dy - 2;
    for (let row: number = 0; row < size; row++)
      for (let column: number = 0; column < size; column++)
        if (column >= x && column < x + side && row >= y && row < y + side) rgb8.fill(255, 3 * (row * size + column), 3 * (row * size + column) + 3);
    return {
      id: "square",
      sourceSha256: "0".repeat(64),
      pixelProvenance: "authored square",
      width: size,
      height: size,
      rgb8,
      camera: {
        type: "pinhole",
        calibration: "supplied-intrinsics",
        distortion: "caller-corrected",
        focalPx: [96, 96],
        skewPx: 0,
        principalPointPx: [48, 48],
        uncertaintyPx: null,
      },
    };
  }
});
