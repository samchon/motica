import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

import type { HumanReachTrajectoryRead } from "../reach-placement/HumanReachTrajectoryRead";

/** Read a stroke goal, including any moving target the goal depends on. */
export function observeStrokeGoal(
  goal: HumanReachTrajectoryRead,
  posture: IAutoMovieMotionHumanPosture,
  time: number,
): ReturnType<NonNullable<HumanReachTrajectoryRead["observe"]>> {
  return goal.observe === undefined
    ? { success: true, value: goal(posture, time) }
    : goal.observe(posture, time);
}
