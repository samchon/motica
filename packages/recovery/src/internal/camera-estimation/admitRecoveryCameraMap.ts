import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieRecoveryCameraChartCreation,
  IAutoMovieRecoveryCameraMapInput,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

import { assertRecoveryCameraMapControls } from "./assertRecoveryCameraMapControls";
import { assertRecoveryCameraSeedControls } from "./assertRecoveryCameraSeedControls";
import { prepareRecoveryCameraViewSet } from "./prepareRecoveryCameraViewSet";

/**
 * Admit exactly three fixed RGB8 views with unique identities and supplied
 * corrected pinhole calibration.
 */
export function admitRecoveryCameraMap(
  input: IAutoMovieRecoveryCameraMapInput,
): IAutoMovieResult<IAutoMovieRecoveryCameraChartCreation.IResult[], IAutoMovieRecoveryError.IAdmission, null> {
  if (input.views.length !== 3)
    return refuseRecoveryAdmission(
      "$input.views", input.views.length, "Exactly three views.",
      "invalid-camera-map: a three-view map is required", "Supply three calibrated views of the same scene.",
    );
  const seed: ReturnType<typeof assertRecoveryCameraSeedControls> =
    assertRecoveryCameraSeedControls(input.seedPolicy, input.seedBudget, true);
  if (!seed.success) return seed;
  const map: ReturnType<typeof assertRecoveryCameraMapControls> =
    assertRecoveryCameraMapControls(input.policy, input.budget);
  if (!map.success) return map;
  const prepared: ReturnType<typeof prepareRecoveryCameraViewSet> = prepareRecoveryCameraViewSet(
    input,
    input.budget.maxPixels,
    input.seedBudget.maxPixels,
  );
  if (!prepared.success) return prepared;
  return { success: true, value: prepared.value.charts };
}
