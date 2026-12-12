import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Require both feet to bear before a law whose first phase crouches on them.
 * Parameter reason: The law's explanation of its entry demand.
 * Parameter fix: The law's correction for an unsupported entry.
 * Returns: The check, at whether the left and the right foot are planted in the
 * entry.
 */
export function prepareFloorEntryFeetCheck(
  reason: string,
  fix: string,
): (left: boolean, right: boolean, filmTime?: number, point?: IAutoMovieVector3) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  return (left, right, filmTime, point): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    if (left && right) return { success: true, value: undefined };
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: "not on both feet",
      feasible: { kind: "alternatives", values: ["standing"] },
      reason,
      fix,
    }, filmTime, point);
  };
}
