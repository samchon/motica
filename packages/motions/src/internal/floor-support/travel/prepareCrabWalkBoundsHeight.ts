import type { IAutoMovieBodyMeasure, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { CRAB_WALK_BOUNDS_HIGHEST } from "./CRAB_WALK_BOUNDS_HIGHEST";
import { CRAB_WALK_BOUNDS_LOWEST } from "./CRAB_WALK_BOUNDS_LOWEST";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The pelvis's height over the floor.
 * Parameter measure: The body's stature and hip height.
 * Returns: The reader of the height, metres, at the authored height, statures.
 * It refuses on `height` below `LOWEST` statures or above `HIGHEST` hip
 * heights.
 */
export function prepareCrabWalkBoundsHeight(
  measure: Pick<IAutoMovieBodyMeasure, "stature" | "hipHeight">,
): (share: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const lowest: number = CRAB_WALK_BOUNDS_LOWEST * measure.stature;
  const highest: number = CRAB_WALK_BOUNDS_HIGHEST * measure.hipHeight;
  return (share: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    const metres: number = share * measure.stature;
    if (!(lowest <= metres && metres <= highest))
      return refuseHumanMotion({
        kind: "parameter",
        axis: "height",
        value: share,
        feasible: {
          kind: "range",
          unit: "stature",
          minimum: CRAB_WALK_BOUNDS_LOWEST,
          maximum: highest / measure.stature,
        },
        reason:
          "the bent arms and legs hold the pelvis only within this height",
        fix: "give a pelvis height inside the range",
      });
    return { success: true, value: metres };
  };
}
