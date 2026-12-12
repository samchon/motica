import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleJointOptions,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneWork,
  IAutoMovieResult,
} from "@automovie/interface";

import { spendRecoverySceneWork } from "./spendRecoverySceneWork";

/** Copy one explicit feasible scene request before user checkpoints. */
export function prepareRecoverySceneFeasibleRouting(
  budget: IAutoMovieRecoveryCameraSceneBudget,
  options: IAutoMovieRecoveryFeasibleJointOptions,
  work: IAutoMovieRecoverySceneWork,
): IAutoMovieResult<IAutoMovieRecoverySceneFeasibleRouting, IAutoMovieRecoveryError.ISceneBudget, null> {
  if (budget.maxResidentLinearEntries <= 64)
    throw new Error("camera-scene-feasible: fixed routing retention required");
  const charged: ReturnType<typeof spendRecoverySceneWork> =
    spendRecoverySceneWork(work, budget, "linearWork", 256);
  if (!charged.success) return charged;
  const declared: IAutoMovieRecoveryCameraSceneBudget = {
    maxPixels: budget.maxPixels,
    maxDescriptorPairs: budget.maxDescriptorPairs,
    maxTracks: budget.maxTracks,
    maxObservations: budget.maxObservations,
    maxResectionTrials: budget.maxResectionTrials,
    minimumResectionTrials: budget.minimumResectionTrials,
    maxLocalRefinements: budget.maxLocalRefinements,
    maxRefinementIterations: budget.maxRefinementIterations,
    maxLinearEntries: budget.maxLinearEntries,
    maxSingularSweeps: budget.maxSingularSweeps,
    maxViews: budget.maxViews,
    maxCameraAttempts: budget.maxCameraAttempts,
    maxTotalResectionTrials: budget.maxTotalResectionTrials,
    maxTriangulations: budget.maxTriangulations,
    maxJointFits: budget.maxJointFits,
    maxLinearWork: budget.maxLinearWork,
    maxResidentLinearEntries: budget.maxResidentLinearEntries,
  };
  const feasible: IAutoMovieRecoveryFeasibleJointOptions = {
    directionBudget: {
      maxIterations: options.directionBudget.maxIterations,
      maxEntries: options.directionBudget.maxEntries,
      maxWork: options.directionBudget.maxWork,
    },
    maxResidentLinearEntries: options.maxResidentLinearEntries,
    sqpAcceleration: options.sqpAcceleration,
    adaptiveRegularization: options.adaptiveRegularization,
    laggedLagrangianMetric: options.laggedLagrangianMetric,
  };
  if (
    ![
      feasible.directionBudget.maxIterations,
      feasible.directionBudget.maxEntries,
      feasible.directionBudget.maxWork,
      feasible.maxResidentLinearEntries,
    ].every((value: number): boolean => value > 0) ||
    (feasible.laggedLagrangianMetric === true &&
      feasible.sqpAcceleration !== true) ||
    feasible.directionBudget.maxEntries > declared.maxLinearEntries ||
    feasible.directionBudget.maxWork > declared.maxLinearWork ||
    feasible.maxResidentLinearEntries > declared.maxResidentLinearEntries
  )
    throw new Error(
      "camera-scene-feasible: safe method bounds within scene ceilings required",
    );
  const execution: IAutoMovieRecoveryCameraSceneBudget = {
    ...declared,
    maxResidentLinearEntries: declared.maxResidentLinearEntries - 64,
  };
  feasible.maxResidentLinearEntries = Math.min(
    feasible.maxResidentLinearEntries,
    execution.maxResidentLinearEntries,
  );
  return { success: true, value: { declared, execution, feasible } };
}
