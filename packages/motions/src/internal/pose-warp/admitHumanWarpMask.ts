import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionWarp, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * A mask whose weights lie in [0, 1] and whose rotation rate is at least 1,
 * refused otherwise.
 */
export function admitHumanWarpMask(
  mask: IAutoMovieMotionWarp.IMask | undefined,
  occurrence?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): IAutoMovieResult<IAutoMovieMotionWarp.IMask | undefined, IAutoMovieMotionError, null> {
  if (mask === undefined) return { success: true, value: undefined };
  const weights: readonly number[] = [
    ...(mask.translation === undefined
      ? []
      : [mask.translation.x, mask.translation.y, mask.translation.z]),
    ...(mask.rotation === undefined ? [] : [mask.rotation]),
  ];
  if (weights.some((w: number): boolean => !(0 <= w && w <= 1)))
    return refuseHumanMotion({
      kind: "parameter",
      performer: occurrence?.subject ?? "",
      axis: "mask",
      value: mask,
      reason: "a mask weighs each axis between none and all of the warp",
      fix: "give every translation and rotation weight in [0, 1]",
    }, occurrence?.offset);
  if (mask.rotationRate !== undefined && !(mask.rotationRate >= 1))
    return refuseHumanMotion({
      kind: "parameter",
      performer: occurrence?.subject ?? "",
      axis: "mask.rotationRate",
      value: mask.rotationRate,
      reason: "a turn cannot complete after the translation it lands with",
      fix: "give a rotation rate of 1 or more",
    }, occurrence?.offset);
  return { success: true, value: mask };
}
