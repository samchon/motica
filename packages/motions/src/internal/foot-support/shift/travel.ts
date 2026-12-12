import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Admit a sideways displacement in metres within the planted thigh span.
 */
export function travel(thigh: number, by: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const limit: number = 0.35 * thigh;
  if (Math.abs(by) > limit)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "by",
      value: by,
      feasible: { kind: "range", minimum: -limit, maximum: limit, unit: "m" },
      reason: `a seated shift moves at most ${limit.toFixed(3)} m without stepping; shift several times`,
      fix: "shift several times, each within the limit",
    });
  return { success: true, value: by };
}
