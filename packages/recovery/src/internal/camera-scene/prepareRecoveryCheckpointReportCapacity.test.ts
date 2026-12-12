import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoveryMapPose,
  IAutoMovieRecoverySceneWork,
} from "@automovie/interface";

import { prepareRecoveryCheckpointReportCapacity } from "./prepareRecoveryCheckpointReportCapacity";

describe("prepareRecoveryCheckpointReportCapacity", (): void => {
  const identity: IAutoMovieRecoveryMapPose = {
    rotation: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    translation: [0, 0, 0],
  };

  test("reserves one pending report for a direct checkpoint", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    const result: ReturnType<typeof prepareRecoveryCheckpointReportCapacity> =
      prepareRecoveryCheckpointReportCapacity(identity, budget(), policy(), work);
    // A direct checkpoint persists no report, so only one 512-entry slot is
    // reserved, and the fit keeps its own 512-entry reserve.
    assert.ok(result.success);
    assert.deepEqual(result.value.reporting, { sceneEntries: 3584, fitEntries: 1536, reservedEntries: 512 });
    assert.equal(work.linearWork, 256);
  });

  test("copies the fit request", (): void => {
    const options: IAutoMovieRecoveryFeasibleJointOptions = policy();
    const result: ReturnType<typeof prepareRecoveryCheckpointReportCapacity> =
      prepareRecoveryCheckpointReportCapacity(identity, budget(), options, ledger());
    options.directionBudget.maxIterations = 10;
    options.maxResidentLinearEntries = 1;
    assert.ok(result.success);
    assert.deepEqual(result.value.feasible, policy());
  });

  test("requires the exact identity first camera and charges the refused work", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    const moved: IAutoMovieRecoveryMapPose[] = [
      { ...identity, translation: [1, 0, 0] },
      { ...identity, rotation: [0, 1, 0, -1, 0, 0, 0, 0, 1] },
    ];
    for (const pose of moved)
      assert.throws(
        () => prepareRecoveryCheckpointReportCapacity(pose, budget(), policy(), work),
        /identity gauge required/u,
      );
    assert.equal(work.linearWork, moved.length * 256);
  });
});

function budget(): IAutoMovieRecoveryCameraSceneBudget {
  return {
    maxPixels: 100,
    maxDescriptorPairs: 100,
    maxTracks: 10,
    maxObservations: 20,
    maxResectionTrials: 4,
    minimumResectionTrials: 1,
    maxLocalRefinements: 1,
    maxRefinementIterations: 3,
    maxLinearEntries: 1000,
    maxSingularSweeps: 96,
    maxViews: 4,
    maxCameraAttempts: 1,
    maxTotalResectionTrials: 4,
    maxTriangulations: 3,
    maxJointFits: 2,
    maxLinearWork: 1000,
    maxResidentLinearEntries: 4096,
  };
}

function policy(): IAutoMovieRecoveryFeasibleJointOptions {
  return {
    directionBudget: { maxIterations: 3, maxEntries: 100, maxWork: 100 },
    maxResidentLinearEntries: 2048,
    sqpAcceleration: undefined,
    adaptiveRegularization: undefined,
    laggedLagrangianMetric: undefined,
  };
}

function ledger(): IAutoMovieRecoverySceneWork {
  return {
    cameraAttempts: 0,
    resectionTrials: 0,
    triangulations: 0,
    triangulationRefusals: 0,
    jointFits: 0,
    jointIterationAttempts: 0,
    linearWork: 0,
  };
}
