import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraPairInput,
  IAutoMovieRecoveryCameraResidualsScore,
  IAutoMovieRecoveryHomographyConsensusFitting,
  IAutoMovieRecoveryHomographyFitting,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  isRecoveryCameraNumericalRefusal,
} from "../camera-constraints/isRecoveryCameraNumericalRefusal";
import { fitRecoveryHomography } from "../image-calibration/fitRecoveryHomography";
import {
  measureRecoveryHomographyErrors,
} from "../image-calibration/measureRecoveryHomographyErrors";
import {
  requiredRecoveryCameraTrials,
} from "../image-calibration/requiredRecoveryCameraTrials";
import {
  sampleRecoveryCameraIndices,
} from "../image-calibration/sampleRecoveryCameraIndices";
import {
  scoreRecoveryCameraResiduals,
} from "../image-calibration/scoreRecoveryCameraResiduals";

/**
 * Test a homography explanation over the existing epipolar inlier
 * population.
 */
export function fitRecoveryHomographyConsensus(
  first: readonly (readonly [number, number])[],
  second: readonly (readonly [number, number])[],
  policy: IAutoMovieRecoveryCameraPairInput["policy"],
  budget: IAutoMovieRecoveryCameraPairInput["budget"],
  checkpoint: (completed: number, total: number) => AutoMovieRecoveryBudgetCallback.ICheckpointStatus,
): IAutoMovieResult<IAutoMovieRecoveryHomographyConsensusFitting.IResult, IAutoMovieRecoveryError.IInterruption, null> {
  if (first.length !== second.length || first.length < 4)
    throw new Error(
      "camera-homography: four or more final epipolar inliers required",
    );
  const forbiddenSupport: number = Math.ceil(
    policy.maximumHomographyOverlapFraction * first.length,
  );
  const required: number = requiredRecoveryCameraTrials(
    first.length,
    forbiddenSupport,
    4,
    policy.samplingConfidence,
  );
  let trials: number = 0,
    numericalRefusals: number = 0,
    refitRefusals: number = 0;
  let model: IAutoMovieRecoveryHomographyFitting.IResult | null = null;
  let score: IAutoMovieRecoveryCameraResidualsScore.IResult = {
    indices: [],
    medianPx: null,
    p90Px: null,
  };
  while (
    trials < budget.maxRansacTrials &&
    (trials < budget.minimumRansacTrials || trials < required) &&
    score.indices.length < forbiddenSupport
  ) {
    const polled: ReturnType<typeof checkpoint> = checkpoint(trials, budget.maxRansacTrials);
    if (polled?.success === false) return polled;
    // ASCII HOMO separates the planar stream from the epipolar proposal domain.
    const sample: number[] = sampleRecoveryCameraIndices(
      first.length,
      4,
      policy.samplingSeed,
      0x484f4d4f,
      trials,
    );
    trials++;
    let candidate: IAutoMovieRecoveryHomographyFitting.IResult;
    let candidateScore: IAutoMovieRecoveryCameraResidualsScore.IResult;
    try {
      const fitted: ReturnType<typeof fitRecoveryHomography> = fitRecoveryHomography(
        sample.map((at: number): readonly [number, number] => first[at]!),
        sample.map((at: number): readonly [number, number] => second[at]!),
        policy.minimumDesignSingularRatio,
        budget.maxSingularSweeps,
      );
      if (!fitted.success) {
        numericalRefusals++;
        continue;
      }
      candidate = fitted.value;
      candidateScore = scoreRecoveryCameraResiduals(
        measureRecoveryHomographyErrors(candidate, first, second),
        policy.maximumHomographyTransferPx,
      );
    } catch (error: unknown) {
      if (!isRecoveryCameraNumericalRefusal(error)) throw error;
      numericalRefusals++;
      continue;
    }
    if (
      candidateScore.indices.length < score.indices.length ||
      (candidateScore.indices.length === score.indices.length &&
        (candidateScore.medianPx ?? Infinity) >= (score.medianPx ?? Infinity))
    )
      continue;
    for (
      let refit: number = 0;
      refit < 3 && candidateScore.indices.length >= 4;
      refit++
    ) {
      try {
        const fitted: ReturnType<typeof fitRecoveryHomography> = fitRecoveryHomography(
          candidateScore.indices.map(
            (at: number): readonly [number, number] => first[at]!,
          ),
          candidateScore.indices.map(
            (at: number): readonly [number, number] => second[at]!,
          ),
          policy.minimumDesignSingularRatio,
          budget.maxSingularSweeps,
        );
        if (!fitted.success) {
          refitRefusals++;
          break;
        }
        const refined: typeof candidate = fitted.value;
        const next: typeof candidateScore = scoreRecoveryCameraResiduals(
          measureRecoveryHomographyErrors(refined, first, second),
          policy.maximumHomographyTransferPx,
        );
        const unchanged: boolean =
          next.indices.length === candidateScore.indices.length &&
          next.indices.every(
            (value: number, at: number): boolean =>
              value === candidateScore.indices[at],
          );
        if (
          next.indices.length < candidateScore.indices.length ||
          (next.indices.length === candidateScore.indices.length &&
            (next.medianPx ?? Infinity) >=
              (candidateScore.medianPx ?? Infinity))
        )
          break;
        candidate = refined;
        candidateScore = next;
        if (unchanged) break;
      } catch (error: unknown) {
        if (!isRecoveryCameraNumericalRefusal(error)) throw error;
        refitRefusals++;
        break;
      }
    }
    model = candidate;
    score = candidateScore;
  }
  const polled: ReturnType<typeof checkpoint> = checkpoint(trials, budget.maxRansacTrials);
  if (polled?.success === false) return polled;
  const value: IAutoMovieRecoveryHomographyConsensusFitting.IResult = {
    model,
    score,
    population: first.length,
    forbiddenSupport,
    trials,
    requiredTrialsAtForbiddenSupport: required !== Infinity ? required : null,
    conditionalTrialTargetMet:
      trials >= required && trials >= budget.minimumRansacTrials,
    forbiddenOverlapFound: score.indices.length >= forbiddenSupport,
    numericalRefusals,
    refitRefusals,
  };
  return { success: true, value };
}
