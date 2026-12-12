import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import { buildMotionTrajectoryLegs } from "./buildMotionTrajectoryLegs";

/** Validate the authored legs before laying them out and solving the clock. */
export function planMotionTrajectoryLegs(
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
): IAutoMovieMotionTrajectory.IResult {
  return buildMotionTrajectoryLegs(trajectory);
}
