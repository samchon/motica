import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieRecoveryCameraMapBudget,
  IAutoMovieRecoveryCameraMapPolicy,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Admit point, resection and joint-fit controls shared by the fixed triad and
 * incremental camera scene. A valid small cap can still exhaust a later phase.
 */
export function assertRecoveryCameraMapControls(
  policy: IAutoMovieRecoveryCameraMapPolicy,
  budget: IAutoMovieRecoveryCameraMapBudget,
): IAutoMovieResult<undefined, IAutoMovieRecoveryError.IAdmission, null> {
  if (
    policy.maximumReprojectionErrorPx <= 0 ||
    policy.minimumPointParallaxDegrees <= 0 ||
    policy.minimumPointParallaxDegrees >= 90 ||
    policy.minimumResectionInliers < 6 ||
    policy.minimumResectionInlierFraction <= 0 ||
    policy.minimumResectionInlierFraction > 1 ||
    !insideUnitInterval(policy.samplingConfidence) ||
    policy.samplingSeed < 0 ||
    policy.samplingSeed > 0xffffffff ||
    !insideUnitInterval(policy.minimumDesignSingularRatio) ||
    policy.maximumDltNullRatio < 0 ||
    policy.maximumDltNullRatio >= 1 ||
    !insideUnitInterval(policy.maximumRotationProjectionError) ||
    policy.lossScalePx <= 0
  )
    return refuseRecoveryAdmission(
      "$input.policy", policy,
      "A calibrated map policy with at least six resection inliers and admissible projection and sampling thresholds.",
      "camera-admission: invalid map policy",
      "Correct the map policy thresholds and use an unsigned 32-bit sampling seed.",
    );
  if (
    [
      budget.maxPixels,
      budget.maxDescriptorPairs,
      budget.maxTracks,
      budget.maxObservations,
      budget.maxResectionTrials,
      budget.minimumResectionTrials,
      budget.maxLocalRefinements,
      budget.maxRefinementIterations,
      budget.maxLinearEntries,
      budget.maxSingularSweeps,
    ].some((limit: number): boolean => limit < 1) ||
    budget.minimumResectionTrials > budget.maxResectionTrials
  )
    return refuseRecoveryAdmission(
      "$input.budget", budget,
      "Positive map limits with ordered trial bounds.",
      "camera-admission: invalid map budget",
      "Set positive limits and keep each minimum within its cap.",
    );
  return { success: true, value: undefined };
}

function insideUnitInterval(value: number): boolean {
  return value > 0 && value < 1;
}
