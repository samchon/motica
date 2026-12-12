import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a window that does not close after it opens, on its axis.
 */
export function admitHumanWindow(
  axis: string,
  value: string,
  start: number,
  end: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (end <= start)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value,
      feasible: { kind: "range", minimum: start, maximum: null, unit: "s", open: "minimum" },
      reason: `the window closes at ${end} s, not after it opens at ${start} s`,
      fix: "close the window at an instant after the one that opens it",
    });
  return { success: true, value: undefined };
}
