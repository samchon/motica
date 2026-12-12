import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { BEARING as HUMAN_SUPPORT_STEP_PLANTS_BEARING } from "../human-support-step-plants/BEARING";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Require a rise within the walked step's bearing interval.
 */
export function admitRise(rise: number, onto: string | undefined): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (Math.abs(rise) > HUMAN_SUPPORT_STEP_PLANTS_BEARING)
    return refuseHumanMotion({
      kind: "base",
      axis: "to",
      value: rise,
      feasible: {
        kind: "range",
        minimum: -HUMAN_SUPPORT_STEP_PLANTS_BEARING,
        maximum: HUMAN_SUPPORT_STEP_PLANTS_BEARING,
        unit: "m",
      },
      reason: `the arrival lies ${Math.abs(rise).toFixed(3)} m ${rise > 0 ? "above" : "below"} the floor the step leaves: a step ${rise > 0 ? "up" : "down"}, not a level step`,
      fix: `walk to the support's edge, then climb onto it with climbStairs: count 1, riser ${Math.abs(rise).toFixed(3)}, direction ${rise > 0 ? "up" : "down"}${onto === undefined ? "" : `, on ${onto}`}`,
    });
  return { success: true, value: undefined };
}
