import type { IAutoMovieMotionError, IAutoMovieScheduleEntry } from "@automovie/interface";

import type { AutoMovieMotionHumanPerformance } from "../../perform/AutoMovieMotionHumanPerformance";
import { refuse } from "./refuse";

/**
 * Require both takes' tails to start at the actual group boundary.
 */
export function checkTail(
  performance: Pick<AutoMovieMotionHumanPerformance, "schedule">,
  retained: number,
  join: number,
): IAutoMovieMotionError | undefined {
  const first: IAutoMovieScheduleEntry | undefined =
    performance.schedule.entries.find(
      (entry: IAutoMovieScheduleEntry): boolean => entry.index >= retained,
    );
  if (first?.start !== join) return refuse("suffix.start", first?.start,
    "the tail must start at the join, with no offset back into the retained groups",
    "place the first new action at the end of the retained groups", join);
}
