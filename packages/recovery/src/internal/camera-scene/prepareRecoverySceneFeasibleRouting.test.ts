import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneWork,
} from "@automovie/interface";

import { prepareRecoverySceneFeasibleRouting } from "./prepareRecoverySceneFeasibleRouting";
import { requireRecoveryValue } from "../test/requireRecoveryValue";

describe("prepareRecoverySceneFeasibleRouting", (): void => {
  test("copies the request and keeps 64 resident entries for routing", (): void => {
    const input: IAutoMovieRecoveryCameraSceneBudget = budget();
    const options: IAutoMovieRecoveryFeasibleJointOptions = policy();
    const work: IAutoMovieRecoverySceneWork = ledger();
    const plan: IAutoMovieRecoverySceneFeasibleRouting = requireRecoveryValue(prepareRecoverySceneFeasibleRouting(input, options, work));
    // 4096 declared entries leave 4096 - 64 for execution; the fit's own 2048
    // already fits inside them.
    assert.deepEqual(
      [plan.declared.maxResidentLinearEntries, plan.execution.maxResidentLinearEntries, plan.feasible.maxResidentLinearEntries],
      [4096, 4032, 2048],
    );
    assert.equal(work.linearWork, 256, "fixed routing work");
    input.maxResidentLinearEntries = 100;
    options.directionBudget.maxIterations = 10;
    assert.deepEqual(
      [plan.declared.maxResidentLinearEntries, plan.feasible.directionBudget.maxIterations],
      [4096, 3],
      "later caller edits reach no copy",
    );
  });

  test("clamps the fit's resident limit to the execution remainder", (): void => {
    const plan: IAutoMovieRecoverySceneFeasibleRouting = requireRecoveryValue(prepareRecoverySceneFeasibleRouting(
      budget(),
      { ...policy(), maxResidentLinearEntries: 4096 },
      ledger(),
    ));
    assert.equal(plan.feasible.maxResidentLinearEntries, 4032);
  });

  test("refuses missing routing retention before charging anything", (): void => {
    const work: IAutoMovieRecoverySceneWork = ledger();
    assert.throws(
      () => prepareRecoverySceneFeasibleRouting({ ...budget(), maxResidentLinearEntries: 64 }, policy(), work),
      /fixed routing retention/u,
    );
    assert.equal(work.linearWork, 0);
  });

  test("refuses unsafe method bounds after charging the routing work", (): void => {
    const cases: readonly [string, IAutoMovieRecoveryFeasibleJointOptions][] = [
      ["zero iterations", { ...policy(), directionBudget: { maxIterations: 0, maxEntries: 100, maxWork: 100 } }],
      ["a lagged metric without SQP", { ...policy(), laggedLagrangianMetric: true }],
      ["entries over the scene", { ...policy(), directionBudget: { maxIterations: 3, maxEntries: 1001, maxWork: 100 } }],
      ["work over the scene", { ...policy(), directionBudget: { maxIterations: 3, maxEntries: 100, maxWork: 1001 } }],
      ["residency over the scene", { ...policy(), maxResidentLinearEntries: 4097 }],
    ];
    for (const [label, options] of cases) {
      const work: IAutoMovieRecoverySceneWork = ledger();
      assert.throws(() => prepareRecoverySceneFeasibleRouting(budget(), options, work), /safe method bounds/u, label);
      assert.equal(work.linearWork, 256, `${label} charge`);
    }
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
