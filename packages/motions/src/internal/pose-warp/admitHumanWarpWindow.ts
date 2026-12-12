import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A landing instant after its opening one, refused otherwise.
 */
export function admitHumanWarpWindow(
  time: number,
  start: number,
  occurrence?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (!(time > start))
    return refuseHumanMotion({
      kind: "parameter",
      performer: occurrence?.subject ?? "",
      axis: "time",
      value: time,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: "a warp lands after its window opens",
      fix: "name a landing instant after the opening instant",
    }, occurrence?.offset);
  return { success: true, value: time };
}
