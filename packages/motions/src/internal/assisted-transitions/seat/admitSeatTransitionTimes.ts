import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Require room for preparation, transfer, and completion on the authored clock. */
export function admitSeatTransitionTimes(
  first: number,
  second: number,
  end: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (0 < first && first < second && second < end) return { success: true, value: end };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "at",
    value: [first, second],
    reason: "both transition instants must be strictly ordered inside the action",
    fix: "leave positive time before, between and after the two instants",
  });
}
