import type {
  AutoMovieRecoverySceneWorkKind,
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryError,
  IAutoMovieRecoverySceneWork,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoverySceneBudget } from "./refuseRecoverySceneBudget";
/** Add a nonnegative charge to one scene ledger category. */
export function spendRecoverySceneWork(
  work: IAutoMovieRecoverySceneWork,
  budget: IAutoMovieRecoveryCameraSceneBudget,
  kind: AutoMovieRecoverySceneWorkKind,
  amount: number,
): IAutoMovieResult<null, IAutoMovieRecoveryError.ISceneBudget> {
  const { maxJointFits, maxRefinementIterations } = budget;
  // A negative factor allows no joint iterations, even when two negative caps
  // would multiply to a positive limit.
  const jointIterationLimit: number = Math.min(
    Math.max(0, maxJointFits) * Math.max(0, maxRefinementIterations),
    Number.MAX_SAFE_INTEGER,
  );
  const limits: Record<AutoMovieRecoverySceneWorkKind, number> = {
    cameraAttempts: budget.maxCameraAttempts,
    resectionTrials: budget.maxTotalResectionTrials,
    triangulations: budget.maxTriangulations,
    jointFits: budget.maxJointFits,
    linearWork: budget.maxLinearWork,
    jointIterationAttempts: jointIterationLimit,
  };
  const limit: number = limits[kind];
  const spent: number = work[kind];
  if (amount < 0 || amount > limit - spent)
    return refuseRecoverySceneBudget(
      kind,
      `$work.${kind}`,
      amount,
      limit - spent,
      `camera-scene-budget: ${kind} exhausted`,
    );
  work[kind] += amount;
  return { success: true, value: null };
}
