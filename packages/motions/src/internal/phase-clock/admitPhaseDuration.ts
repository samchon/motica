import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Seconds given for a phase, refused on its axis when negative. */
export function admitPhaseDuration(
  axis: string,
  length: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (length < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: length,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `a phase lasts ${length} s`,
      fix: "give the phase a length of 0 or more seconds",
    });
  return { success: true, value: length };
}
