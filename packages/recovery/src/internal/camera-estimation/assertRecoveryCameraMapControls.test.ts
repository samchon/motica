import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraMapPolicy,
} from "@automovie/interface";

import { createRecoveryMapInput } from "../test/recovery/createRecoveryMapInput";
import { assertRecoveryAdmissionFailure } from "../test/assertRecoveryAdmissionFailure";
import { assertRecoveryCameraMapControls } from "./assertRecoveryCameraMapControls";

describe("assertRecoveryCameraMapControls", (): void => {
  const base: IAutoMovieRecoveryCameraMapInput = createRecoveryMapInput(1, 1);
  const policy: IAutoMovieRecoveryCameraMapPolicy = base.policy;
  const budget: IAutoMovieRecoveryCameraMapBudget = base.budget;

  test("admits each policy boundary that stays inside its interval", (): void => {
    const admitted: readonly Partial<IAutoMovieRecoveryCameraMapPolicy>[] = [
      { minimumResectionInliers: 6 },
      { minimumResectionInlierFraction: 1 },
      { samplingSeed: 0 },
      { samplingSeed: 0xffffffff },
      { maximumDltNullRatio: 0 },
      { minimumPointParallaxDegrees: 89.999 },
    ];
    for (const change of admitted)
      assert.ok(assertRecoveryCameraMapControls({ ...policy, ...change }, budget).success, JSON.stringify(change));
  });

  test("refuses each policy value outside its interval", (): void => {
    const refused: readonly Partial<IAutoMovieRecoveryCameraMapPolicy>[] = [
      { maximumReprojectionErrorPx: 0 },
      { minimumPointParallaxDegrees: 0 },
      { minimumPointParallaxDegrees: 90 },
      { minimumResectionInliers: 5 },
      { minimumResectionInlierFraction: 0 },
      { minimumResectionInlierFraction: 1.5 },
      { samplingConfidence: 0 },
      { samplingConfidence: 1 },
      { samplingSeed: -1 },
      { samplingSeed: 0x100000000 },
      { minimumDesignSingularRatio: 1 },
      { maximumDltNullRatio: -0.1 },
      { maximumDltNullRatio: 1 },
      { maximumRotationProjectionError: 0 },
      { lossScalePx: 0 },
    ];
    for (const change of refused)
      assertRecoveryAdmissionFailure(assertRecoveryCameraMapControls({ ...policy, ...change }, budget), /invalid map policy/u, JSON.stringify(change));
  });

  test("refuses a nonpositive limit and a minimum above the resection cap", (): void => {
    for (const limit of Object.keys(budget) as (keyof IAutoMovieRecoveryCameraMapBudget)[])
      assertRecoveryAdmissionFailure(assertRecoveryCameraMapControls(policy, { ...budget, [limit]: 0 }), /invalid map budget/u, limit);
    assert.ok(assertRecoveryCameraMapControls(policy, { ...budget, minimumResectionTrials: budget.maxResectionTrials }).success);
    assertRecoveryAdmissionFailure(assertRecoveryCameraMapControls(policy, { ...budget, minimumResectionTrials: budget.maxResectionTrials + 1 }),
      /invalid map budget/u,
    );
  });
});
