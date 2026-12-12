import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHeldUse,
} from "@automovie/interface";

import { prepareHeldUseGrip } from "./prepareHeldUseGrip";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The key of an act that keeps the grasp a held tool was taken up by, or null
 * when it keeps none: the act's statement checked, then `key`.
 * Parameter context: The action's context.
 * Parameter side: The holding hand.
 * Parameter kept: What the act states of the held tool.
 * Parameter region: The region of the performer's own the act works at; null when
 * it works elsewhere (a partner, a sheet).
 * Returns: The key, or null without a grasp.
 * A `parameter` refusal on `other` when it comes
 * without a grasp, and on `grasp` when it comes without a prop, a point or
 * a region of the performer's own.
 */
export function prepareKeptHeldUse(
  context: Parameters<typeof prepareHeldUseGrip>[0],
  side: AutoMovieHumanSide,
  kept: IAutoMovieMotionHumanHeldUse.IKept,
  region: AutoMovieHumanoidRegion | null,
): IAutoMovieResult<IAutoMovieMotionHumanGrasp.IKey | null, IAutoMovieMotionError, null> {
  if (kept.grasp === undefined) {
    if (kept.other !== undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "other",
        value: kept.other,
        feasible: null,
        reason:
          "a second hand is laid on a held prop where the kept grasp presents it, and this act keeps no grasp",
        fix: "name the grasp the prop was taken up by, or leave out the other handle",
      });
    return { success: true, value: null };
  }
  if (kept.prop === undefined || kept.point === undefined || region === null)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "grasp",
      value: kept.grasp,
      feasible: null,
      reason:
        "a grasp kept through an act brings a held prop's point to a region of the performer's own body, and this act names no held prop, no point or no such region",
      fix: `pick up a prop by a ${kept.grasp.handle} handle for this use${kept.point === undefined ? "" : ` with its ${kept.point}`} and name it as the prop, at a region of the performer's own body, or leave out the grasp`,
    });
  return prepareHeldUseGrip(
    context,
    side,
    kept.prop,
    kept.point,
    kept.grasp,
    region,
  );
}
