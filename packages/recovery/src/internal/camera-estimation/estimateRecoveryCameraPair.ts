import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieRecoveryOperator,
  IAutoMovieRecoveryCameraPairAdmission,
  IAutoMovieRecoveryCameraPairEstimate,
  IAutoMovieRecoveryCameraPairInput,
  IAutoMovieRecoveryImageFeaturesExtraction,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import { matchRecoveryImageFeatures } from "../camera-tracks/matchRecoveryImageFeatures";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import {
  extractRecoveryImageFeatures,
} from "../image-descriptors/extractRecoveryImageFeatures";
import { admitRecoveryCameraPair } from "./admitRecoveryCameraPair";
import { createRecoveryCameraEstimate } from "./createRecoveryCameraEstimate";

/**
 * Observe automatic image correspondences and estimate a calibrated relative
 * pose. Two unchanged RGB charts, corrected supplied intrinsics and a static
 * scene are caller premises. Integer coordinates denote pixel centres.
 * Harris/ANMS points, oriented gradient matching and calibrated consensus
 * require no manual point, mask, trained model or reference geometry.
 * Appearance repetition, occlusion and large viewpoint changes may leave no
 * observable camera and must be refused.
 *
 * A completed operation is partial: the artifact may accept a conditional
 * relative pose or record every camera refusal, and neither outcome recovers a
 * surface or physical scale. A cancellation preserves any usable observations.
 * Cancellation is cooperative at progress checkpoints; a blocked
 * synchronous event loop cannot receive a later event-loop cancellation. Caller
 * callbacks may request cancellation but cannot change the admitted policy or
 * provenance.
 */
export function estimateRecoveryCameraPair(
  input: IAutoMovieRecoveryCameraPairInput,
  options: Pick<IAutoMovieRecoveryOptions, "cancelled" | "onProgress"> = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraPairEstimate> {
  const operator: AutoMovieRecoveryOperator = "calibrated-image-pair-v1";
  let admitted: boolean = false,
    callback: boolean = false;
  const polling: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(polling))
      return interruptedRecovery(operator, recoveryCancellation("camera-observation"));
    const admission: ReturnType<typeof admitRecoveryCameraPair> = admitRecoveryCameraPair(input);
    if (!admission.success) return interruptedRecovery(operator, admission);
    const prepared: IAutoMovieRecoveryCameraPairAdmission.IResult = admission.value;
    const stable: IAutoMovieRecoveryCameraPairInput = {
      ...input,
      policy: { ...input.policy },
      budget: { ...input.budget },
      views: input.views.map(
        (view: (typeof input.views)[number]): typeof view => ({
          ...view,
          camera: {
            ...view.camera,
            focalPx: [...view.camera.focalPx],
            principalPointPx: [...view.camera.principalPointPx],
          },
        }),
      ),
    };
    admitted = true;
    function checkpoint(phase: string, completed: number, total: number): AutoMovieRecoveryBudgetCallback.ICheckpointStatus {
      if (pollRecoveryCancellation(polling)) return recoveryCancellation(phase);
      callback = true;
      options.onProgress?.(phase, completed, total);
      callback = false;
      return pollRecoveryCancellation(polling) ? recoveryCancellation(phase) : undefined;
    }
    const features: IAutoMovieRecoveryImageFeaturesExtraction.IResult[] = [];
    const start: ReturnType<typeof checkpoint> = checkpoint("image-features", 0, 2);
    if (start?.success === false) return interruptedRecovery(operator, start);
    for (const view of stable.views) {
      const extracted: ReturnType<typeof extractRecoveryImageFeatures> =
        extractRecoveryImageFeatures(view, stable.policy, stable.budget);
      if (!extracted.success) return interruptedRecovery(operator, extracted);
      features.push(extracted.value);
      const polled: ReturnType<typeof checkpoint> = checkpoint("image-features", features.length, 2);
      if (polled?.success === false) return interruptedRecovery(operator, polled);
    }
    const matching: ReturnType<typeof checkpoint> = checkpoint("descriptor-matching", 0, 1);
    if (matching?.success === false) return interruptedRecovery(operator, matching);
    const matches: ReturnType<typeof matchRecoveryImageFeatures> =
      matchRecoveryImageFeatures(
        features[0]!.points,
        features[1]!.points,
        stable.policy.descriptorDistanceRatio,
        stable.budget.maxDescriptorPairs,
        "$input.budget.maxDescriptorPairs",
      );
    if (!matches.success) return interruptedRecovery(operator, matches);
    const matched: ReturnType<typeof checkpoint> = checkpoint("descriptor-matching", 1, 1);
    if (matched?.success === false) return interruptedRecovery(operator, matched);
    const estimated: ReturnType<typeof createRecoveryCameraEstimate> =
      createRecoveryCameraEstimate(
        stable,
        features,
        matches.value,
        prepared.charts,
        checkpoint,
      );
    if (!estimated.success) return interruptedRecovery(operator, estimated);
    const value: IAutoMovieRecoveryCameraPairEstimate = estimated.value;
    const finished: ReturnType<typeof checkpoint> = checkpoint("observations-ready", 1, 1);
    return completeRecovery(
      operator,
      "partial",
      value,
      [
        value.success
          ? "Conditional calibrated relative pose accepted"
          : `Camera refused: ${value.refusalReasons.join(", ")}`,
        "Supplied intrinsics and scene rigidity are assertions; metric scale, unseen geometry and a recovered surface remain unobserved",
        "Deterministic sampling targets and local fit residuals do not establish physical correspondence truth or estimated covariance",
      ],
      [...(estimated.warnings ?? []), ...(finished?.success === false ? finished.errors : [])],
    );
  } catch (error: unknown) {
    return terminateRecovery(
      operator,
      admitted || callback || polling.callback ? "failed" : "refused",
      [error instanceof Error ? error.message : String(error)],
    );
  }
}
