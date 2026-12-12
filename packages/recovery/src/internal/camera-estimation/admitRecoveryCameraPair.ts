import type {
  IAutoMovieRecoveryError,
  IAutoMovieResult,
  IAutoMovieRecoveryCameraPairAdmission,
  IAutoMovieRecoveryCameraPairInput,
} from "@automovie/interface";

import { refuseRecoveryAdmission } from "../operation-results/refuseRecoveryAdmission";

import type { IRecoveryCameraViewSet } from "./IRecoveryCameraViewSet";
import { assertRecoveryCameraSeedControls } from "./assertRecoveryCameraSeedControls";
import { prepareRecoveryCameraViewSet } from "./prepareRecoveryCameraViewSet";

/**
 * Admit exactly two fixed RGB8 views with unique identities under one
 * asserted scene.
 */
export function admitRecoveryCameraPair(
  input: IAutoMovieRecoveryCameraPairInput,
): IAutoMovieResult<IAutoMovieRecoveryCameraPairAdmission.IResult, IAutoMovieRecoveryError.IAdmission, null> {
  if (input.views.length !== 2)
    return refuseRecoveryAdmission(
      "$input.views", input.views.length, "Exactly two views.",
      "invalid-camera-input: a two-view pair is required", "Supply two calibrated views of the same scene.",
    );
  const seed: ReturnType<typeof assertRecoveryCameraSeedControls> =
    assertRecoveryCameraSeedControls(input.policy, input.budget);
  if (!seed.success) return seed;
  const prepared: ReturnType<typeof prepareRecoveryCameraViewSet> = prepareRecoveryCameraViewSet(
    input,
    input.budget.maxPixels,
    input.budget.maxPixels,
  );
  if (!prepared.success) return prepared;
  const { charts, pixels }: IRecoveryCameraViewSet = prepared.value;
  return { success: true, value: { charts: [charts[0]!, charts[1]!], pixels } };
}
