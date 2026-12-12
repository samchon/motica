import type {
  AutoMovieRecoveryBudgetCallback,
  AutoMovieRecoveryOperator,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapEstimate,
  IAutoMovieRecoveryCameraMapInput,
  IAutoMovieRecoveryCameraSetObservation,
  IAutoMovieRecoveryOptions,
  IAutoMovieRecoveryResult,
} from "@automovie/interface";

import { completeRecovery } from "../operation-results/completeRecovery";
import { terminateRecovery } from "../operation-results/terminateRecovery";
import type { IRecoveryCancellation } from "../cancellation/IRecoveryCancellation";
import { pollRecoveryCancellation } from "../cancellation/pollRecoveryCancellation";
import { recoveryCancellation } from "../cancellation/recoveryCancellation";
import { interruptedRecovery } from "../operation-results/interruptedRecovery";
import { admitRecoveryCameraMap } from "./admitRecoveryCameraMap";
import { createRecoveryCameraMap } from "./createRecoveryCameraMap";
import { observeRecoveryCameraSet } from "./observeRecoveryCameraSet";

/**
 * Observe three fixed calibrated RGB images and register a sparse camera triad.
 * The first two are the explicit seed; the third is resected against their
 * independently triangulated points before joint reprojection refinement.
 * Corrected supplied intrinsics and a rigid scene remain caller assertions.
 *
 * Completion is partial: inspect the value's accepted-sparse-map, seed-only or
 * refused state. Sparse points are fitting evidence, not an editable recovered
 * surface, physical scale, covariance or proof of material correspondence.
 * Cancellation is synchronous and cooperative between bounded observation,
 * matching, proposal and complete local-fit phases. A blocked event loop cannot
 * deliver a later event-loop cancellation. Keep borrowed RGB bytes stable until
 * return.
 */
export function estimateRecoveryCameraMap(
  input: IAutoMovieRecoveryCameraMapInput,
  options: Pick<IAutoMovieRecoveryOptions, "cancelled" | "onProgress"> = {},
): IAutoMovieRecoveryResult<IAutoMovieRecoveryCameraMapEstimate> {
  const operator: AutoMovieRecoveryOperator = "calibrated-three-camera-map-v1";
  let admitted: boolean = false,
    callback: boolean = false;
  const polling: IRecoveryCancellation = {
    probe: options.cancelled,
    requested: false,
    callback: false,
  };
  try {
    if (pollRecoveryCancellation(polling))
      return interruptedRecovery(operator, recoveryCancellation("camera-map-admission"));
    const admission: ReturnType<typeof admitRecoveryCameraMap> = admitRecoveryCameraMap(input);
    if (!admission.success) return interruptedRecovery(operator, admission);
    const charts: IAutoMovieRecoveryCameraChartCreation.IResult[] = admission.value;
    const stable: IAutoMovieRecoveryCameraMapInput = {
      ...input,
      seedPolicy: { ...input.seedPolicy },
      seedBudget: { ...input.seedBudget },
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
    const observation: ReturnType<typeof observeRecoveryCameraSet> =
      observeRecoveryCameraSet(
        stable.views,
        stable.seedPolicy,
        stable.seedBudget,
        stable.budget.maxDescriptorPairs,
        (phase: string, completed: number, total: number): AutoMovieRecoveryBudgetCallback.ICheckpointStatus =>
          checkpoint(`map-${phase}`, completed, total),
        "$input.seedBudget",
        "$input.budget.maxDescriptorPairs",
      );
    if (!observation.success) return interruptedRecovery(operator, { ...observation, value: null });
    const observed: IAutoMovieRecoveryCameraSetObservation = observation.value;
    const mapped: ReturnType<typeof createRecoveryCameraMap> = createRecoveryCameraMap(
      stable,
      observed.features,
      charts,
      observed.pairs,
      observed.descriptorComparisons,
      checkpoint,
    );
    if (!mapped.success) return interruptedRecovery(operator, mapped);
    const value: IAutoMovieRecoveryCameraMapEstimate = mapped.value;
    const finished: ReturnType<typeof checkpoint> = checkpoint("camera-map-ready", 1, 1);
    return completeRecovery(
      operator,
      "partial",
      value,
      [
        value.status === "accepted-sparse-map"
          ? "Conditional three-camera sparse map accepted"
          : `Map incomplete: ${value.refusalReasons.join(", ")}`,
        "Supplied intrinsics and rigidity remain assertions; metric scale, covariance, material correspondence truth, unseen geometry and an editable surface remain unobserved",
        "Only seed-supported tracks are triangulated in this version; conflicting and unsupported tracks remain explicit",
      ],
      [...(mapped.warnings ?? []), ...(finished?.success === false ? finished.errors : [])],
    );
  } catch (error: unknown) {
    return terminateRecovery(
      operator,
      admitted || callback || polling.callback ? "failed" : "refused",
      [error instanceof Error ? error.message : String(error)],
    );
  }
}
