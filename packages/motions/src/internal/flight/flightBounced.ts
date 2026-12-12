import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepare as prepareHumanFlightBouncePrepare } from "../airborne-motion/prepare-human-flight-bounce/prepare";

/**
 * Time a trampoline bout before authoring its phases: each flight's
 * take-off, apex and touchdown second and its apex height.
 */
export function flightBounced(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IBed,
): ReturnType<typeof prepareHumanFlightBouncePrepare> {
  return prepareHumanFlightBouncePrepare(context.body.massModel.mass, props);
}
