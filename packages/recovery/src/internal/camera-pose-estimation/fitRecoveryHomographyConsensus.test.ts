import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieRecoveryHomographyConsensusFitting } from "@automovie/interface";

import { createRecoveryMapNumericalFixture } from "../test/recovery/createRecoveryMapNumericalFixture";
import { fitRecoveryHomographyConsensus } from "./fitRecoveryHomographyConsensus";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("fitRecoveryHomographyConsensus", (): void => {
  const fixture = createRecoveryMapNumericalFixture();

  function fit(first: [number, number][], second: [number, number][]): IAutoMovieRecoveryHomographyConsensusFitting.IResult {
    return requireRecoveryValue(fitRecoveryHomographyConsensus(first, second, fixture.input.seedPolicy, fixture.input.seedBudget, (): undefined => undefined));
  }

  /** A known projective map with a perspective row. */
  const homography: number[] = [1.1, 0.05, 12, -0.03, 0.95, -8, 1e-4, -2e-4, 1];
  function transfer(point: [number, number]): [number, number] {
    const h: number[] = homography;
    const w: number = h[6] * point[0] + h[7] * point[1] + h[8];
    return [(h[0] * point[0] + h[1] * point[1] + h[2]) / w, (h[3] * point[0] + h[4] * point[1] + h[5]) / w];
  }

  test("finds forbidden overlap for pairs related by one homography", (): void => {
    const first: [number, number][] = fixture.pixels[0];
    const result: IAutoMovieRecoveryHomographyConsensusFitting.IResult = fit(first, first.map(transfer));
    // Ceil(0.9 * 40) pairs make the overlap forbidden.
    assert.deepEqual([result.population, result.forbiddenSupport, result.forbiddenOverlapFound], [40, 36, true]);
    const model = result.model;
    assert.ok(model !== null, "the explaining homography");
    const h: number[] = model.matrix;
    for (const point of first) {
      const w: number = h[6] * point[0] + h[7] * point[1] + h[8];
      const expected: [number, number] = transfer(point);
      assert.ok(
        Math.abs((h[0] * point[0] + h[1] * point[1] + h[2]) / w - expected[0]) <= 1e-6 &&
          Math.abs((h[3] * point[0] + h[4] * point[1] + h[5]) / w - expected[1]) <= 1e-6,
        `transfer of ${point.join(", ")}`,
      );
    }
  });

  test("finds no forbidden overlap for a nonplanar scene under parallax", (): void => {
    const result: IAutoMovieRecoveryHomographyConsensusFitting.IResult = fit(fixture.pixels[0], fixture.pixels[1]);
    assert.equal(result.forbiddenOverlapFound, false);
    assert.ok(result.score.indices.length < result.forbiddenSupport, `${result.score.indices.length} supported`);
  });

  test("refuses fewer than four pairs and unpaired points", (): void => {
    const first: [number, number][] = fixture.pixels[0];
    assert.throws(() => fit(first.slice(0, 3), first.slice(0, 3).map(transfer)), /four or more final epipolar inliers/u);
    assert.throws(() => fit(first, first.slice(1).map(transfer)), /four or more final epipolar inliers/u);
  });
});
