import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Locate the rejected entry at the slip observation. */
export function entryRefusal(reason: string, filmTime: number, point?: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "base",
    axis: "slip",
    value: null,
    reason,
    fix: "stage both soles at rest, or continue a shared tangential slide on the same plane",
  }, filmTime, point);
}
