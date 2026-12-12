import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareReachable } from "../pickup/pick-up-posture/prepareReachable";

/**
 * Refuse a working point whose wrist lies beyond the arm.
 * Parameter context: The action's context.
 * Parameter side: The working hand.
 * Parameter points: The working point's targets, world metres.
 * Parameter lever: The working point from the wrist, world-turned, metres.
 * With the distance, when any wrist lies beyond the
 * straight arm.
 */
export function requireHeldStrokeReach(
  context: IAutoMovieMotionHumanActionContext<object>,
  side: AutoMovieHumanSide,
  points: readonly IAutoMovieVector3[],
  lever: IAutoMovieVector3,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (points.length === 0) return { success: true, value: undefined };
  const check: ReturnType<ReturnType<typeof prepareReachable>> =
    prepareReachable(context, side)(context.entry.posture);
  for (const point of points) {
    const reached: ReturnType<typeof check> = check(AutoMovieEngineVector3.subtract(point, lever));
    if (!reached.success) return reached;
  }
  return { success: true, value: undefined };
}
