import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Keep the authored closing second and require distinct seconds for all keys. */
export function admitHumanTraceKeySeconds(
  times: number[],
  end: number,
  context?: IAutoMovieMotionHumanActionContext,
  start: number = 0,
): IAutoMovieResult<readonly number[], IAutoMovieMotionError, null> {
  times[times.length - 1] = end;
  if (
    end === Infinity ||
    times.some((time: number, i: number): boolean => i > 0 && time <= times[i - 1]!)
  )
    return refuseHumanMotion(
      {
        performer: context?.subject ?? "",
        kind: "parameter",
        axis: "end",
        value: end,
        reason: "the stroke has no distinct finite seconds for each point",
        fix: "give the stroke a longer positive window or separate its points in time",
      },
      context === undefined ? undefined : context.offset + start,
    );
  return { success: true, value: times };
}
