import type { IAutoMovieMotionTrajectory, IAutoMovieResult } from "@automovie/interface";

import { readMotionTrajectoryError } from "./readMotionTrajectoryError";

/** Return an authored trajectory finding before a plan can be sampled. */
export function refuseTrajectory(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  feasible: IAutoMovieMotionTrajectory.IError["feasible"] = null,
  kind?: IAutoMovieMotionTrajectory.IError["kind"],
): IAutoMovieResult.IFailure<null, IAutoMovieMotionTrajectory.IError> {
  return {
    success: false,
    value: null,
    errors: [readMotionTrajectoryError(axis, value, reason, fix, feasible, kind)],
  };
}
