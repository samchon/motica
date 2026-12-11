import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Locate the rejected clock at the slip observation. */
export function clockRefusal(reason: string, value: number, filmTime: number, point?: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "parameter",
    axis: "end",
    value,
    reason,
    fix: "give the slip a finite action clock and place a continuation directly after its predecessor",
  }, filmTime, point);
}
