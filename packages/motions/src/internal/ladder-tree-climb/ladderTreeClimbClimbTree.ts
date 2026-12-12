import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanLadderTreeClimb } from "../../climbing/AutoMovieMotionHumanLadderTreeClimb";
import { climbCourse } from "./climbCourse";

/**
 * Climb a fixed tree using both hands and its declared branch supports.
 */
export function ladderTreeClimbClimbTree(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanLadderTreeClimb.ITreeClimb>,
): ReturnType<typeof climbCourse> {
  const { seconds, ...route }: AutoMovieMotionHumanLadderTreeClimb.ITreeClimb = context.params;
  return climbCourse(context, { ...route, type: "branches" }, seconds);
}
