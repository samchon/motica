import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraSceneInput,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

import { assertRecoveryCameraMapControls } from "./assertRecoveryCameraMapControls";
import { assertRecoveryCameraSeedControls } from "./assertRecoveryCameraSeedControls";
import { prepareRecoveryCameraViewSet } from "./prepareRecoveryCameraViewSet";

/**
 * Admit at least three fixed RGB8 views within the scene's view cap, and
 * return supplied corrected pinhole charts in source order.
 */
export function admitRecoveryCameraScene(
  input: IAutoMovieRecoveryCameraSceneInput,
): IAutoMovieResult<IAutoMovieRecoveryCameraChartCreation.IResult[], IAutoMovieRecoveryError.IAdmission, null> {
  if (input.views.length < 3)
    return refuseRecoveryAdmission(
      "$input.views", input.views.length, "At least three views.",
      "invalid-camera-scene: a set of at least three views is required", "Supply at least three calibrated views of the same scene.",
    );
  const budget: typeof input.budget = input.budget;
  if (
    [
      budget.maxViews,
      budget.maxCameraAttempts,
      budget.maxTotalResectionTrials,
      budget.maxTriangulations,
      budget.maxJointFits,
      budget.maxLinearWork,
      budget.maxResidentLinearEntries,
    ].some((limit: number): boolean => limit < 1) ||
    budget.maxViews < 3
  )
    return refuseRecoveryAdmission(
      "$input.budget", budget, "At least three views and positive incremental work limits.",
      "invalid-camera-scene: invalid view or incremental work budget",
      "Allow at least three views and a positive amount of each kind of work.",
    );
  if (input.views.length > budget.maxViews)
    return refuseRecoveryAdmission(
      "$input.views", input.views.length, "At most " + budget.maxViews + " views.",
      "invalid-camera-scene: views exceed the view budget", "Reduce the view count or increase maxViews.",
    );
  const seed: ReturnType<typeof assertRecoveryCameraSeedControls> =
    assertRecoveryCameraSeedControls(input.seedPolicy, input.seedBudget, true);
  if (!seed.success) return seed;
  const map: ReturnType<typeof assertRecoveryCameraMapControls> =
    assertRecoveryCameraMapControls(input.policy, budget);
  if (!map.success) return map;
  const prepared: ReturnType<typeof prepareRecoveryCameraViewSet> = prepareRecoveryCameraViewSet(
    input,
    input.budget.maxPixels,
    input.seedBudget.maxPixels,
  );
  if (!prepared.success) return prepared;
  return { success: true, value: prepared.value.charts };
}
