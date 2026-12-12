import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryCameraSceneEstimate,
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryMapJointFit,
  IAutoMovieRecoverySceneWork,
  IAutoMovieResult,
} from "@automovie/interface";

import type { RecoverySceneSeedReportObserver } from "./RecoverySceneSeedReportObserver";
import { spendRecoverySceneWork } from "./spendRecoverySceneWork";

/**
 * Create the observer that transfers the latest completed seed fit into the
 * refusal report target.
 */
export function createRecoverySceneSeedReportObserver(
  target: Pick<IAutoMovieRecoveryCameraSceneEstimate, "refusedSeedJoint">,
  work: IAutoMovieRecoverySceneWork,
  budget: IAutoMovieRecoveryCameraSceneBudget,
): IAutoMovieResult<RecoverySceneSeedReportObserver, IAutoMovieRecoveryError.ISceneBudget, null> {
  const setup: ReturnType<typeof spendRecoverySceneWork> =
    spendRecoverySceneWork(work, budget, "linearWork", 32);
  if (!setup.success) return setup;
  let pending: boolean = false;
  const value: RecoverySceneSeedReportObserver = (
    _points: number,
    _observations: number,
    report: IAutoMovieRecoveryMapJointFit | null,
  ): ReturnType<RecoverySceneSeedReportObserver> => {
    if (!pending) {
      const charged: ReturnType<typeof spendRecoverySceneWork> =
        spendRecoverySceneWork(work, budget, "linearWork", 64);
      if (!charged.success) return charged;
      pending = true;
      return;
    }
    if (report === null)
      throw new Error("camera-scene-report: completed seed report required");
    target.refusedSeedJoint = report;
    pending = false;
  };
  return { success: true, value };
}
