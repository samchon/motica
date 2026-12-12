import type {
  AutoMovieHumanLimb,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieSeededChainFit,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A vanished wrist arc cannot jump to another elbow path. If no arc takes
 * the requested turn, the retained seed can still reach with the turn relaxed.
 * Legs keep their fitted ankle and leave support admission to the caller.
 */
export function readHumanLimbFit(
  limb: AutoMovieHumanLimb,
  fitted: IAutoMovieSeededChainFit,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieSeededChainFit, IAutoMovieMotionError, null> {
  if (
    fitted.seed?.vanished === true &&
    fitted.seed.unreached !== true &&
    (limb === "leftArm" || limb === "rightArm")
  )
    return refuseHumanMotion({
      kind: "reach",
      axis: "rotation",
      value: limb,
      reason: `the ${limb}'s hand turn leaves every swivel its continued elbow can reach: the arc of swivels where the wrist's range and the forearm's twist admit the turn vanished, and the next lies on another elbow path`,
      fix: "ease the hand's asked turn or move its site so one elbow path keeps it, or plan the span so the elbow changes path between frames",
    }, filmTime);
  return { success: true, value: fitted };
}
