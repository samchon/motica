import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneWork,
} from "@automovie/interface";

import { prepareRecoverySceneReportCapacity } from "./prepareRecoverySceneReportCapacity";

describe("prepareRecoverySceneReportCapacity", (): void => {
  test("reserves one report per camera attempt plus the seed inside the execution limit", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    const result: ReturnType<typeof prepareRecoverySceneReportCapacity> = prepareRecoverySceneReportCapacity(routing(1), work);
    // Two retained reports and the pending slot reserve 3 * 512 entries.
    assert.ok(result.success);
    assert.deepEqual(result.value.reporting, { sceneEntries: 2496, fitEntries: 1536, reservedEntries: 1536 });
    assert.equal(result.value.execution.maxResidentLinearEntries, 2496, "execution keeps only the remainder");
    assert.equal(work.linearWork, 256, "fixed reporting work");
  });

  test("leaves the declared limits and the fit request untouched", (): void => {
    const input: IAutoMovieRecoverySceneFeasibleRouting = routing(1);
    const result: ReturnType<typeof prepareRecoverySceneReportCapacity> = prepareRecoverySceneReportCapacity(input, ledger());
    assert.equal(input.execution.maxResidentLinearEntries, 4032, "input execution");
    assert.ok(result.success);
    assert.equal(result.value.declared, input.declared, "declared limits");
    assert.equal(result.value.feasible, input.feasible, "fit request");
  });

  test("refuses when the reports fill the execution limit, after charging", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    // Eight attempts reserve 9 * 512 = 4608 entries, more than 4032.
    const result: ReturnType<typeof prepareRecoverySceneReportCapacity> = prepareRecoverySceneReportCapacity(routing(7), work);
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map(({ kind, value }) => [kind, value]),
      [["feasible-capacity", { resource: "resident", required: 4608, limit: 4032 }]],
    );
    assert.equal(work.linearWork, 256);
  });

  test("refuses reporting work beyond the execution budget", (): void => {
    const work: IAutoMovieRecoverySceneWork = { ...ledger(), linearWork: 745 };
    const result: ReturnType<typeof prepareRecoverySceneReportCapacity> = prepareRecoverySceneReportCapacity(routing(1), work);
    assert.ok(!result.success);
    assert.deepEqual(
      result.errors.map(({ kind, value }) => [kind, value]),
      [["scene-budget", { resource: "linearWork", required: 256, limit: 255 }]],
    );
    assert.equal(work.linearWork, 745);
  });
});

function routing(cameraAttempts: number): IAutoMovieRecoverySceneFeasibleRouting {
  const declared: IAutoMovieRecoveryCameraSceneBudget = {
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
    maxCameraAttempts: cameraAttempts,
    maxTotalResectionTrials: 4,
    maxTriangulations: 3,
    maxJointFits: 2,
    maxLinearWork: 1000,
    maxResidentLinearEntries: 4096,
  };
  return {
    declared,
    execution: { ...declared, maxResidentLinearEntries: 4032 },
    feasible: {
      directionBudget: { maxIterations: 3, maxEntries: 100, maxWork: 100 },
      maxResidentLinearEntries: 2048,
    },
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
