import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStand,
} from "@automovie/interface";

import { STAND_SECONDS } from "./STAND_SECONDS";
import { prepareStand } from "./prepareStand";

/**
 * Plan a stand.
 * @param context The action's context.
 * @param side The side of the law that stands on this body, whose frame the
 * side-to-side sway is signed in: a left side's sway mirrors a right
 * side's. The right when absent, as for a stand acting with no side.
 * @returns The plan.
 * When the seconds are not positive or the sway is
 * negative.
 */
export function planStand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStand.IParams>,
  side: AutoMovieHumanSide = "right",
): ReturnType<ReturnType<typeof prepareStand>> {
  const duration: number = context.params.hold ?? STAND_SECONDS;
  return prepareStand(context, side)(duration);
}
