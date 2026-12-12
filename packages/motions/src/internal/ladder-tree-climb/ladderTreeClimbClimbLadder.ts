import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanLadderTreeClimb } from "../../climbing/AutoMovieMotionHumanLadderTreeClimb";
import { climbCourse } from "./climbCourse";

/**
 * Move between holds on a fixed ladder using both hands.
 */
export function ladderTreeClimbClimbLadder(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLadderTreeClimb.ILadderClimb>,
): ReturnType<typeof climbCourse> {
  const { seconds, ...route }: AutoMovieMotionHumanLadderTreeClimb.ILadderClimb = context.params;
  return climbCourse(context, { ...route, type: "ladder" }, seconds);
}
