import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanPickUpMoving,
} from "@automovie/interface";

import { AutoMovieMotionHumanHandling } from "../../handling/AutoMovieMotionHumanHandling";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { pickUpIntercept } from "./pickUpIntercept";
import { planMovingPickUpGrasp } from "./planMovingPickUpGrasp";

/**
 * Intercept a mounted prop on a translating support at an authored time. The
 * hand matches incoming velocity at closure, brakes over the load phase, and
 * lifts with the ordinary pickup's stance, grip and cancellation rules.
 * Register this law in the performance's `laws` and the typed authoring chain.
 */
export const pickUpMoving: Omit<IAutoMovieMotionHumanActionLaw<IAutoMovieMotionHumanPickUpMoving>, "plan"> &
  Record<"plan", typeof planPickUpMoving> =
  {
    name: "pickUpMoving",
    family: "pickUp",
    interrupts: AutoMovieMotionHumanHandling.pickUpCuts,
    plan: planPickUpMoving,
  };

/**
 * Intercept a mounted prop on a translating support at an authored time. The
 * hand matches incoming velocity at closure, brakes over the load phase, and
 * lifts with the ordinary pickup's stance, grip and cancellation rules.
 * Register this law in the performance's `laws` and the typed authoring chain.
 */
function planPickUpMoving(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPickUpMoving>,
): ReturnType<typeof planMovingPickUpGrasp> {
  const intercepted: ReturnType<typeof pickUpIntercept> =
    pickUpIntercept(context, context.params.closeAt);
  if (!intercepted.success) return intercepted;
  return withContactWarnings(planMovingPickUpGrasp(context, intercepted.value), intercepted);
}
