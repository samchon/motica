import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFlight,
} from "@automovie/interface";

import { measureHumanFlightTether } from "../airborne-motion/prepare-human-flight-tether/measureHumanFlightTether";

/**
 * Measure the first taut and lowest instants of the virtual cord from rest.
 */
export function flightMeasureTether(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanFlight.IMeasureTether,
): IAutoMovieMotionHumanFlight.ITetherMeasure {
  return measureHumanFlightTether(context, props);
}
