import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Name the exact authored envelope whose action clock cannot be placed. */
export function badStrum(
  axis: string,
  value: number | readonly number[],
  reason: string,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
  time: number = 0,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    performer: context?.subject ?? "",
    kind: "parameter",
    axis,
    value,
    reason,
    fix: "place distinct strum boundaries around all its crossings on the passage clock",
  }, context === undefined ? undefined : context.offset + time);
}
