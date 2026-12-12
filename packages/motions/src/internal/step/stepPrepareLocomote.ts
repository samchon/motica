import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { prepareLocomotion } from "./prepareLocomotion";

/**
 * Prepare a foot schedule and its end before laying out the action's clock.
 * Each placement reuses that route and foot schedule.
 */
export function stepPrepareLocomote(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
): ReturnType<typeof prepareLocomotion> {
  return prepareLocomotion(context, props);
}
