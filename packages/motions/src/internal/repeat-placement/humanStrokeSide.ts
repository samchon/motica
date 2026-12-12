import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanRepeat,
} from "@automovie/interface";

import { humanStrokeNeeded } from "./humanStrokeNeeded";
import { humanStrokeSideOf } from "./humanStrokeSideOf";

/**
 * The arm a stroke moves: the side of its own effector, or of the point the
 * command names. Refuses as `arm` does for a missing or non-arm point.
 */
export function humanStrokeSide(
  context: IAutoMovieMotionHumanActionContext,
  stroke: IAutoMovieMotionHumanRepeat.IStroke,
  effector: IAutoMovieMotionHumanEffector | undefined,
  time: number = 0,
): ReturnType<typeof humanStrokeSideOf> {
  if (stroke.type === "between") return humanStrokeSideOf(context, stroke.from.effector, time);
  const point: ReturnType<typeof humanStrokeNeeded> = humanStrokeNeeded(effector === undefined ? {} : { effector }, stroke, context, time);
  if (!point.success) return point;
  return humanStrokeSideOf(context, point.value, time);
}
