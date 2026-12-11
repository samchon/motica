import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { prepareHumanFlightRotation } from "../airborne-motion/prepareHumanFlightRotation";

/**
 * Read a turning flight's seconds, angular momentum and apex for this body.
 */
export function flightMeasureRotate(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureRotate,
): IAutoMovieMotionHumanFlight.IRotateMeasure {
  const rotation: ReturnType<typeof prepareHumanFlightRotation> =
    prepareHumanFlightRotation(context, props, "measure");
  return rotation.success ? { ...rotation, value: rotation.value.measure } : { ...rotation, value: null };
}
