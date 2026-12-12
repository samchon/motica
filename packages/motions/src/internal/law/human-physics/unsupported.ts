import type { IAutoMovieMotionError, IAutoMovieMotionHumanBalance, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Name the requested part when the action cannot balance it on its actual
 * supports.
 */
export function unsupported(
  part: IAutoMovieMotionHumanBalance.Part,
  reason: string,
  filmTime?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "parameter",
    axis: "balance.by",
    value: part,
    feasible: null,
    reason,
    fix: "choose a supported balancing part or omit balance",
  }, filmTime);
}
