import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { buildTimedMotionTrajectory } from "./buildTimedMotionTrajectory";

/** Plan timed samples and report authored time and facing defects. */
export function planTimedMotionTrajectory(
  samples: readonly IAutoMovieMotionTrajectory.ISample[],
): IAutoMovieMotionTrajectory.IResult {
  return buildTimedMotionTrajectory(samples);
}
