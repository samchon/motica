import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit a positive whole number of repeated stroke cycles. */
export function admitHumanRepeatCount(
  count: number,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  time: number = 0,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (!Number.isInteger(count) || count < 1)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "count",
      value: count,
      reason:
        "a repeated stroke makes a whole number of cycles, at least one",
      fix: "give a positive whole count",
    }, context === undefined ? undefined : context.offset + time);
  return { success: true, value: count };
}
