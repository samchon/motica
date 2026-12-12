import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** A requested event must agree with the fitted support transition. */
export function admitContactTime(
  axis: "commit" | "seatContact",
  proposed: number | undefined,
  fitted: number,
  filmTime: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  if (proposed === undefined || Math.abs(proposed - fitted) <= 1e-9)
    return { success: true, value: null };
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value: proposed,
    feasible: { kind: "range", minimum: fitted, maximum: fitted, unit: "s" },
    reason: `the fitted mount reaches ${axis} at ${fitted.toFixed(3)} s`,
    fix: "use the fitted mount event or omit its explicit assertion",
  }, filmTime);
}
