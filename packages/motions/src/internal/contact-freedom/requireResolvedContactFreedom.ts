import type { IAutoMovieMotionContactFreedom, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Require directions and slide limits in the limb's rest frame. */
export function requireResolvedContactFreedom(
  freedom: IAutoMovieMotionContactFreedom | undefined,
): IAutoMovieResult<true, IAutoMovieMotionError, null> {
  if (
    freedom?.type === "path" ||
    (freedom?.type === "slab" && freedom.of !== undefined)
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: freedom.type === "path" ? "freedom.along" : "freedom.of",
      value: freedom.type === "path" ? freedom.along : freedom.of,
      reason: "this contact freedom needs its frame resolved in the limb",
      fix: "resolve the freedom with AutoMovieMotionHumanContactFreedom.prepareAt",
    });
  return { success: true, value: true };
}
