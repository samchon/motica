import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraPairAdmission,
  IAutoMovieRecoveryCameraPairInput,
} from "@automovie/interface";

import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import { assertRecoveryAdmissionFailure } from "../test/assertRecoveryAdmissionFailure";
import { requireRecoveryValue } from "../test/requireRecoveryValue";
import { admitRecoveryCameraPair } from "./admitRecoveryCameraPair";

describe("admitRecoveryCameraPair", (): void => {
  // Two 2 x 3 views of six pixels each, bounded by one twelve-pixel budget.
  function input(): IAutoMovieRecoveryCameraPairInput {
    const base: IAutoMovieRecoveryCameraMapInput = createRecoveryMapInput(2, 3);
    return {
      schema: "automovie-recovery-camera-pair-v1",
      objectId: base.objectId,
      rigidity: base.rigidity,
      cohort: base.cohort,
      views: base.views.slice(0, 2),
      policy: base.seedPolicy,
      budget: { ...base.seedBudget, maxPixels: 12 },
    };
  }

  test("returns both charts and the admitted pixel count", (): void => {
    const source: IAutoMovieRecoveryCameraPairInput = input();
    const admitted: IAutoMovieRecoveryCameraPairAdmission.IResult = requireRecoveryValue(admitRecoveryCameraPair(source));
    assert.equal(admitted.pixels, 12);
    assert.deepEqual(
      admitted.charts.map((chart) => chart.matrix[2]),
      source.views.map((view) => view.camera.principalPointPx[0]),
    );
  });

  test("requires exactly two views", (): void => {
    const source: IAutoMovieRecoveryCameraPairInput = input();
    for (const views of [source.views.slice(0, 1), [...source.views, { ...source.views[0], id: "view-2" }]])
      assertRecoveryAdmissionFailure(admitRecoveryCameraPair({ ...source, views }), /two-view pair is required/u, `${views.length} views`);
  });

  test("bounds the pair by its one pixel budget inclusively", (): void => {
    const source: IAutoMovieRecoveryCameraPairInput = input();
    assertRecoveryAdmissionFailure(admitRecoveryCameraPair({ ...source, budget: { ...source.budget, maxPixels: 11 } }), /pixels exceed/u);
  });

  test("admits the seed controls", (): void => {
    const source: IAutoMovieRecoveryCameraPairInput = input();
    assertRecoveryAdmissionFailure(admitRecoveryCameraPair({ ...source, budget: { ...source.budget, maxFeatures: 0 } }), /invalid seed budget/u);
  });
});
