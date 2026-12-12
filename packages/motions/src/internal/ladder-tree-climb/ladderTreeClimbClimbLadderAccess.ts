import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanLadderTreeClimb } from "../../climbing/AutoMovieMotionHumanLadderTreeClimb";
import { climbCourse } from "./climbCourse";

/**
 * Climb between the floor and a named landing using both hands.
 */
export function ladderTreeClimbClimbLadderAccess(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLadderTreeClimb.ILadderAccess>,
): ReturnType<typeof climbCourse> {
  const { ladder, rungs, landing, seconds }: AutoMovieMotionHumanLadderTreeClimb.ILadderAccess = context.params;
  return climbCourse(
    context,
    { type: "ladder", ladder, rungs, landing },
    seconds,
  );
}
