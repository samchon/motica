import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a value that is not positive.
 */
export function positive(axis: string, value: number, unit: string): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  if (value <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit,
        open: "minimum",
      },
      reason: `the flight's ${axis} must be positive`,
      fix: `give a positive ${axis}`,
    });
  return { success: true, value };
}
