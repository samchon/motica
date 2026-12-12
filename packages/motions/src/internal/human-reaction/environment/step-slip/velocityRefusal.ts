import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Locate the rejected velocity at the slip observation. */
export function velocityRefusal(value: IAutoMovieVector3, reason: string, filmTime: number, point?: IAutoMovieVector3): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "base",
    axis: "velocity",
    value,
    reason,
    fix: "give both soles the body's tangential velocity on the same plane within the film's refinement",
  }, filmTime, point);
}
