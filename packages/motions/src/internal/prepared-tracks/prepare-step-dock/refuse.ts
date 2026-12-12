import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Report the failed boarding premise in the action's existing refusal form.
 */
export function refuse(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  filmTime?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "base",
    axis,
    value,
    feasible: null,
    reason,
    fix,
  }, filmTime);
}
