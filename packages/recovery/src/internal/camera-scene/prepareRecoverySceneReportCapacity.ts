import type {
  IAutoMovieRecoveryError,
  IAutoMovieRecoverySceneFeasibleRouting,
  IAutoMovieRecoverySceneWork,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  prepareRecoveryFeasibleReportCapacity,
} from "../camera-constraints/prepareRecoveryFeasibleReportCapacity";
import { spendRecoverySceneWork } from "./spendRecoverySceneWork";

/** Reserve fit-report retention inside an admitted scene seed transaction. */
export function prepareRecoverySceneReportCapacity(
  routing: IAutoMovieRecoverySceneFeasibleRouting,
  work: IAutoMovieRecoverySceneWork,
): IAutoMovieResult<IAutoMovieRecoverySceneFeasibleRouting, IAutoMovieRecoveryError, null> {
  const charged: ReturnType<typeof spendRecoverySceneWork> =
    spendRecoverySceneWork(work, routing.execution, "linearWork", 256);
  if (!charged.success) return charged;
  const reporting: ReturnType<typeof prepareRecoveryFeasibleReportCapacity> =
    prepareRecoveryFeasibleReportCapacity(
      routing.execution.maxResidentLinearEntries,
      routing.feasible.maxResidentLinearEntries,
      routing.declared.maxCameraAttempts + 1,
    );
  if (!reporting.success) return reporting;
  return {
    success: true,
    value: {
      ...routing,
      execution: {
        ...routing.execution,
        maxResidentLinearEntries: reporting.value.sceneEntries,
      },
      reporting: reporting.value,
    },
  };
}
