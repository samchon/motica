import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanJump,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { JUMP_LANDING_UPRIGHT } from "./JUMP_LANDING_UPRIGHT";

/**
 * Choose the heading for touchdown, absorption and the final stance.
 *
 * A two-foot landing requires complete somersault turns. A partial twist can
 * turn the footprints on the level floor, where there is room for both.
 */
export function jumpLandingHeading(
  params: Pick<IAutoMovieMotionHumanJump.IParams, "rotation" | "to" | "on">,
  heading: number,
  context?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const somersault: number = params.rotation?.somersault ?? 0;
  const twist: number = params.rotation?.twist ?? 0;
  // The somersault turns the body's up axis about its lateral axis; a
  // two-foot landing needs it upright again, its cosine to world up one.
  if (Math.cos(2 * Math.PI * somersault) < 1 - JUMP_LANDING_UPRIGHT)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "turns",
      value: params.rotation,
      reason: "a two-foot jump landing needs an upright terminal axis",
      fix: "give complete somersault revolutions for a two-foot landing",
      performer: context?.subject ?? "",
    }, context?.offset);
  const remainder: number = twist % 1;
  if (remainder === 0) return { success: true, value: heading };
  if (params.on !== undefined || params.to.y !== 0)
    return refuseHumanMotion({
      kind: "affordance",
      axis: params.on === undefined ? "to" : "on",
      value: params.on ?? params.to.y,
      reason:
        "a fractional twist needs room for both rotated footprints on the level floor",
      fix: "author a floor landing at zero height or use a complete twist on this support",
      performer: context?.subject ?? "",
    }, context?.offset);
  return { success: true, value: heading + 360 * remainder };
}
