import type {
  IAutoMovieRecoveryCameraSceneBudget,
  IAutoMovieRecoveryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoverySceneBudget } from "./refuseRecoverySceneBudget";

/**
 * Check scalar slots for the retained joint design and optional transient
 * work.
 */
export function assertRecoverySceneLinearRetention(
  budget: IAutoMovieRecoveryCameraSceneBudget,
  cameras: number,
  observations: number,
  landmarks: number,
  transientEntries: number = 0,
): IAutoMovieResult<null, IAutoMovieRecoveryError.ISceneBudget> {
  const width: number = 6 * cameras - 7;
  const slots: number =
    16 * observations * (width + 4) +
    16 * width * width +
    12 * landmarks * (width + 4) +
    transientEntries +
    64;
  if (
    cameras < 2 ||
    [
      cameras,
      observations,
      landmarks,
      transientEntries,
      slots,
      budget.maxResidentLinearEntries,
    ].some((value: number): boolean => value < 0) ||
    slots > budget.maxResidentLinearEntries
  )
    return refuseRecoverySceneBudget(
      "resident",
      "$budget.maxResidentLinearEntries",
      slots,
      budget.maxResidentLinearEntries,
      "camera-scene-budget: retained linear scalar slots exhausted",
    );
  return { success: true, value: null };
}
