import type {
  AutoMovieRecoveryBudgetCallback,
  IAutoMovieRecoveryCameraBudget,
  IAutoMovieRecoveryCameraPolicy,
  IAutoMovieRecoveryCameraSetObservation,
  IAutoMovieRecoveryCameraView,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { matchRecoveryImageFeatures } from "../camera-tracks/matchRecoveryImageFeatures";
import {
  countRecoveryImageDescriptorComparisons,
} from "../image-descriptors/countRecoveryImageDescriptorComparisons";
import {
  extractRecoveryImageFeatures,
} from "../image-descriptors/extractRecoveryImageFeatures";
import { refuseRecoveryCameraBudget } from "../operation-results/refuseRecoveryCameraBudget";

/**
 * Extract features from every admitted resident RGB8 view and match every
 * view pair in both directions.
 */
export function observeRecoveryCameraSet(
  views: readonly IAutoMovieRecoveryCameraView[],
  policy: IAutoMovieRecoveryCameraPolicy,
  budget: IAutoMovieRecoveryCameraBudget,
  maximumComparisons: number,
  checkpoint: AutoMovieRecoveryBudgetCallback.Progress,
  budgetPath: string = "$input.budget",
  maximumPath: string = "$input.maximumComparisons",
): IAutoMovieResult<IAutoMovieRecoveryCameraSetObservation, IAutoMovieRecoveryError, IAutoMovieRecoveryCameraSetObservation | null> {
  const value: IAutoMovieRecoveryCameraSetObservation = { features: [], pairs: [], descriptorComparisons: 0 };
  const { features, pairs }: IAutoMovieRecoveryCameraSetObservation = value;
  function interrupted(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieRecoveryError>,
  ): IAutoMovieResult.IFailure<IAutoMovieRecoveryCameraSetObservation | null, IAutoMovieRecoveryError> {
    return { ...failure, value: features.length === 0 ? null : value };
  }
  let descriptors: number = 0;
  for (const view of views) {
    const polled: ReturnType<typeof checkpoint> = checkpoint("image-features", features.length, views.length);
    if (polled?.success === false) return interrupted(polled);
    const extracted: ReturnType<typeof extractRecoveryImageFeatures> = extractRecoveryImageFeatures(view, policy, budget, budgetPath);
    if (!extracted.success) return interrupted(extracted);
    features.push(extracted.value);
    descriptors += extracted.value.points.length;
  }
  const extracted: ReturnType<typeof checkpoint> = checkpoint("image-features", views.length, views.length);
  if (extracted?.success === false) return interrupted(extracted);
  // Each eligible target compares against every descriptor outside its own view.
  let required: number = 0;
  for (const feature of features)
    required += countRecoveryImageDescriptorComparisons(descriptors - feature.points.length, feature.points.length);
  if (required > maximumComparisons)
    return interrupted(refuseRecoveryCameraBudget(
      maximumPath, required, maximumComparisons, "camera-map: aggregate descriptor pair budget exhausted",
    ));
  const path: string = `${budgetPath}.maxDescriptorPairs`;
  const pairCount: number = (views.length * (views.length - 1)) / 2;
  function match(source: number, target: number): ReturnType<typeof matchRecoveryImageFeatures> {
    const first: (typeof features)[number] = features[source]!;
    const second: (typeof features)[number] = features[target]!;
    const count: number = countRecoveryImageDescriptorComparisons(first.points.length, second.points.length);
    const result: ReturnType<typeof matchRecoveryImageFeatures> = matchRecoveryImageFeatures(
      first.points, second.points, policy.descriptorDistanceRatio, budget.maxDescriptorPairs, path, count,
    );
    if (result.success) value.descriptorComparisons += count;
    return result;
  }
  for (let first: number = 0; first < views.length; first++)
    for (let second: number = first + 1; second < views.length; second++) {
      const polled: ReturnType<typeof checkpoint> = checkpoint("descriptor-matching", pairs.length, pairCount);
      if (polled?.success === false) return interrupted(polled);
      const forward: ReturnType<typeof match> = match(first, second);
      if (!forward.success) return interrupted(forward);
      const reverse: ReturnType<typeof match> = match(second, first);
      if (!reverse.success) return interrupted(reverse);
      pairs.push({ first, second, forward: forward.value, reverse: reverse.value });
    }
  const finished: ReturnType<typeof checkpoint> = checkpoint("descriptor-matching", pairCount, pairCount);
  return finished?.success === false ? interrupted(finished) : { success: true, value };
}
