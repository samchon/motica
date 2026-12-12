import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraPairInput,
  IAutoMovieRecoveryCameraResidualsScore,
  IAutoMovieRecoveryEpipolarConsensusFitting,
  IAutoMovieRecoveryEpipolarErrorsMeasurement,
  IAutoMovieRecoveryEpipolarModelRefinement,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  isRecoveryCameraNumericalRefusal,
} from "../camera-constraints/isRecoveryCameraNumericalRefusal";
import {
  calibrateRecoveryEpipolarMatrix,
} from "../image-calibration/calibrateRecoveryEpipolarMatrix";
import {
  fitRecoveryEpipolarMatrix,
} from "../image-calibration/fitRecoveryEpipolarMatrix";
import {
  measureRecoveryEpipolarErrors,
} from "../image-calibration/measureRecoveryEpipolarErrors";
import {
  requiredRecoveryCameraTrials,
} from "../image-calibration/requiredRecoveryCameraTrials";
import {
  sampleRecoveryCameraIndices,
} from "../image-calibration/sampleRecoveryCameraIndices";
import {
  scoreRecoveryCameraResiduals,
} from "../image-calibration/scoreRecoveryCameraResiduals";
import { refineRecoveryEpipolarModel } from "./refineRecoveryEpipolarModel";

/**
 * Fit calibrated epipolar support from at least eight tentative pixel pairs
 * under the supplied calibrated charts, trial limits and pixel gate.
 */
export function fitRecoveryEpipolarConsensus(
  firstPoints: readonly (readonly [number, number])[],
  secondPoints: readonly (readonly [number, number])[],
  first: IAutoMovieRecoveryCameraChartCreation.IResult,
  second: IAutoMovieRecoveryCameraChartCreation.IResult,
  policy: IAutoMovieRecoveryCameraPairInput["policy"],
  budget: IAutoMovieRecoveryCameraPairInput["budget"],
  checkpoint: (completed: number, total: number) => AutoMovieRecoveryBudgetCallback.ICheckpointStatus,
): IAutoMovieResult<IAutoMovieRecoveryEpipolarConsensusFitting.IResult, IAutoMovieRecoveryError.IInterruption, null> {
  if (firstPoints.length !== secondPoints.length || firstPoints.length < 8)
    throw new Error("camera-design: at least eight tentative pairs required");
  let matrix: number[] | null = null;
  let score: IAutoMovieRecoveryCameraResidualsScore.IResult = {
    indices: [],
    medianPx: null,
    p90Px: null,
  };
  let trials: number = 0,
    numericalRefusals: number = 0,
    localRefinements: number = 0;
  let localRefinementRefusals: number = 0,
    finalReestimations: number = 0;
  let required: number = Infinity;
  let finalRefinement: IAutoMovieRecoveryEpipolarModelRefinement.IResult | null =
    null;
  while (trials < budget.maxRansacTrials) {
    while (
      trials < budget.maxRansacTrials &&
      (trials < budget.minimumRansacTrials || trials < required)
    ) {
      const polled: ReturnType<typeof checkpoint> = checkpoint(trials, budget.maxRansacTrials);
      if (polled?.success === false) return polled;
      // ASCII FUND gives this model a reproducible domain distinct from HOMO.
      const sample: number[] = sampleRecoveryCameraIndices(
        firstPoints.length,
        8,
        policy.samplingSeed,
        0x46554e44,
        trials,
      );
      trials++;
      let candidate: number[];
      let candidateScore: typeof score;
      try {
        const original: ReturnType<typeof fitRecoveryEpipolarMatrix> =
          fitRecoveryEpipolarMatrix(
            sample.map(
              (at: number): readonly [number, number] => firstPoints[at]!,
            ),
            sample.map(
              (at: number): readonly [number, number] => secondPoints[at]!,
            ),
            policy.minimumDesignSingularRatio,
            budget.maxSingularSweeps,
          );
        if (!original.success) {
          numericalRefusals++;
          continue;
        }
        candidate = calibrateRecoveryEpipolarMatrix(
          original.value.matrix,
          first,
          second,
          budget.maxSingularSweeps,
        ).fundamental;
        const errors: IAutoMovieRecoveryEpipolarErrorsMeasurement.IResult =
          measureRecoveryEpipolarErrors(candidate, firstPoints, secondPoints);
        candidateScore = scoreRecoveryCameraResiduals(
          errors.map(
            (error: (typeof errors)[number]): number | null =>
              error?.signedSampsonPx ?? null,
          ),
          policy.maximumSampsonErrorPx,
        );
      } catch (error: unknown) {
        if (!isRecoveryCameraNumericalRefusal(error)) throw error;
        numericalRefusals++;
        continue;
      }
      if (
        candidateScore.indices.length >= 8 &&
        localRefinements < budget.maxLocalRefinements
      ) {
        localRefinements++;
        try {
          const refined: IAutoMovieRecoveryEpipolarModelRefinement.IResult =
            refineRecoveryEpipolarModel(
              candidate,
              candidateScore,
              firstPoints,
              secondPoints,
              first,
              second,
              policy,
              budget,
            );
          // Subset stability belongs to final qualification, not hypothesis
          // discovery. A spent continuous optimizer still cannot compete.
          const provisional: boolean =
            refined.converged ||
            (refined.refusal === "inlier-refit-budget" &&
              refined.fits.length > 0 &&
              refined.fits.every(
                (fit: (typeof refined.fits)[number]): boolean => fit.converged,
              ));
          if (
            provisional &&
            (refined.score.indices.length > candidateScore.indices.length ||
              (refined.score.indices.length === candidateScore.indices.length &&
                (refined.score.medianPx ?? Infinity) <
                  (candidateScore.medianPx ?? Infinity)))
          ) {
            candidate = refined.matrix;
            candidateScore = refined.score;
          }
          if (!refined.converged) localRefinementRefusals++;
        } catch (error: unknown) {
          if (!isRecoveryCameraNumericalRefusal(error)) throw error;
          localRefinementRefusals++;
        }
      }
      if (
        candidateScore.indices.length < score.indices.length ||
        (candidateScore.indices.length === score.indices.length &&
          (candidateScore.medianPx ?? Infinity) >= (score.medianPx ?? Infinity))
      )
        continue;
      matrix = candidate;
      score = candidateScore;
      required = requiredRecoveryCameraTrials(
        firstPoints.length,
        score.indices.length,
        8,
        policy.samplingConfidence,
      );
    }
    if (matrix === null || score.indices.length < 8) break;
    const polled: ReturnType<typeof checkpoint> = checkpoint(trials, budget.maxRansacTrials);
    if (polled?.success === false) return polled;
    finalReestimations++;
    try {
      finalRefinement = refineRecoveryEpipolarModel(
        matrix,
        score,
        firstPoints,
        secondPoints,
        first,
        second,
        policy,
        budget,
      );
    } catch (error: unknown) {
      if (!isRecoveryCameraNumericalRefusal(error)) throw error;
      localRefinementRefusals++;
      finalRefinement = null;
      break;
    }
    matrix = finalRefinement.matrix;
    score = finalRefinement.score;
    required = requiredRecoveryCameraTrials(
      firstPoints.length,
      score.indices.length,
      8,
      policy.samplingConfidence,
    );
    if (
      !finalRefinement.converged ||
      trials >= Math.max(budget.minimumRansacTrials, required)
    )
      break;
  }
  const polled: ReturnType<typeof checkpoint> = checkpoint(trials, budget.maxRansacTrials);
  if (polled?.success === false) return polled;
  const value: IAutoMovieRecoveryEpipolarConsensusFitting.IResult = {
    matrix,
    score,
    trials,
    requiredTrialsAtFinalSupport: required !== Infinity ? required : null,
    conditionalTrialTargetMet:
      trials >= required && trials >= budget.minimumRansacTrials,
    numericalRefusals,
    localRefinements,
    localRefinementRefusals,
    finalReestimations,
    finalRefinement,
  };
  return { success: true, value };
}
