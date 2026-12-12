import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { admitHumanRepeatCount } from "./admitHumanRepeatCount";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Admit the cycles and open window shared by the two stroke clocks. */
export function admitHumanStrokeClockWindow(
  count: number,
  start: number,
  end: number,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const cycles: ReturnType<typeof admitHumanRepeatCount> = admitHumanRepeatCount(count, context, start);
  if (!cycles.success) return cycles;
  if (end <= start)
    return refuseHumanMotion({
      performer: context?.subject ?? "",
      kind: "parameter",
      axis: "until",
      value: end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: "a repeated stroke's last cycle ends after its first begins",
      fix: "name an end instant after the start instant",
    }, context === undefined ? undefined : context.offset + start);
  return { success: true, value: null };
}
