import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Locate the rejected plane at the slip observation. */
export function planeRefusal(reason: string, value: unknown, filmTime: number, point?: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "ground",
    value,
    reason,
    fix: "give a single upward plane supporting both soles",
  }, filmTime, point);
}
