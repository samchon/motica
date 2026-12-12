import type { IAutoMovieMotionHumanWaterPolo } from "@automovie/interface";

import { readGoals } from "../readGoals";

/**
 * Read the direct goals one ball scores in a placed film.
 *
 * @returns The scoring cues, or `affordance` on `goal` for a movable
 *   goal or a mouth without positive dimensions or a level frame: fix the goal
 *   with its mouth facing the field.
 */
export function goals(
  props: IAutoMovieMotionHumanWaterPolo.IGoal,
): ReturnType<typeof readGoals> {
  return readGoals(props);
}
