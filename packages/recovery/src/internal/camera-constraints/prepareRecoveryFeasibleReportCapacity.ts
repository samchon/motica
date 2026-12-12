import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoveryFeasibleReportCapacity,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseRecoveryFeasibleCapacity } from "./refuseRecoveryFeasibleCapacity";

/**
 * Partition a scene and fit resident budget before retaining diagnostic
 * reports.
 */
export function prepareRecoveryFeasibleReportCapacity(
  sceneEntries: number,
  fitEntries: number,
  persistedReports: number,
): IAutoMovieResult<IAutoMovieRecoveryFeasibleReportCapacity, IAutoMovieRecoveryError, null> {
  const reservedEntries: number = 512 * (persistedReports + 1);
  if (sceneEntries <= 0 || fitEntries <= 0 || persistedReports < 0)
    throw new Error("camera-feasible: safe fixed reporting scope required");
  if (reservedEntries >= sceneEntries)
    return refuseRecoveryFeasibleCapacity(
      "resident",
      "$sceneEntries",
      reservedEntries,
      sceneEntries,
      "A scene resident limit strictly greater than the report reserve.",
    );
  return {
    success: true,
    value: {
      sceneEntries: sceneEntries - reservedEntries,
      fitEntries: Math.min(fitEntries - 512, sceneEntries - reservedEntries),
      reservedEntries,
    },
  };
}
