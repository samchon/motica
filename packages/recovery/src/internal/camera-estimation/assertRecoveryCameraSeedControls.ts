import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieRecoveryCameraBudget,
  IAutoMovieRecoveryCameraPolicy,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

/**
 * Admit the shared two-view feature, matching and qualification controls
 * before building a camera chart or observing borrowed pixels.
 */
export function assertRecoveryCameraSeedControls(
  policy: IAutoMovieRecoveryCameraPolicy,
  budget: IAutoMovieRecoveryCameraBudget,
  nested: boolean = false,
): IAutoMovieResult<undefined, IAutoMovieRecoveryError.IAdmission, null> {
  if (
    policy.minimumCornerResponse <= 0 ||
    !insideUnitInterval(policy.suppressionRobustness) ||
    !insideUnitInterval(policy.descriptorDistanceRatio) ||
    policy.maximumSampsonErrorPx <= 0 ||
    !insideUnitInterval(policy.samplingConfidence) ||
    policy.samplingSeed < 0 ||
    policy.samplingSeed > 0xffffffff ||
    policy.minimumInliers < 8 ||
    !positiveFraction(policy.minimumInlierFraction) ||
    policy.maximumMedianErrorPx <= 0 ||
    policy.maximumP90ErrorPx <= 0 ||
    !positiveFraction(policy.minimumPositiveDepthFraction) ||
    policy.minimumParallaxRadians <= 0 ||
    !positiveFraction(policy.maximumHomographyOverlapFraction) ||
    policy.maximumHomographyTransferPx <= 0 ||
    policy.minimumDesignSingularRatio <= 0 ||
    policy.refinementLossScalePx <= 0
  )
    return refuseRecoveryAdmission(
      nested ? "$input.seedPolicy" : "$input.policy", policy,
      "A calibrated two-view policy with at least eight inliers and admissible sampling and matching thresholds.",
      "camera-admission: invalid seed policy",
      "Correct the seed policy thresholds and use an unsigned 32-bit sampling seed.",
    );
  if (
    [
      budget.maxPixels,
      budget.maxCandidates,
      budget.maxFeatures,
      budget.maxPyramidLevels,
      budget.maxDescriptorPairs,
      budget.maxRansacTrials,
      budget.minimumRansacTrials,
      budget.maxLocalRefinements,
      budget.maxRefinementIterations,
      budget.maxSingularSweeps,
    ].some((limit: number): boolean => limit < 1) ||
    budget.maxFeatures > budget.maxCandidates ||
    budget.minimumRansacTrials > budget.maxRansacTrials
  )
    return refuseRecoveryAdmission(
      nested ? "$input.seedBudget" : "$input.budget", budget,
      "Positive seed limits with ordered trial bounds and no more features than candidates.",
      "camera-admission: invalid seed budget",
      "Set positive limits and keep each minimum within its cap.",
    );
  return { success: true, value: undefined };
}

function insideUnitInterval(value: number): boolean {
  return value > 0 && value < 1;
}

function positiveFraction(value: number): boolean {
  return value > 0 && value <= 1;
}
