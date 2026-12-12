import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanVehicleCabin } from "../../carrier/AutoMovieMotionHumanVehicleCabin";
import { prepare } from "./prepare";

/**
 * Follow a moving yoke or stick with one hand while scanning an instrument
 * and moving the throttle with the other.
 */
export function vehicleCabinPilot(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleCabin.IPilot>,
): ReturnType<typeof prepare> {
  const { yoke, instrument, throttle }: AutoMovieMotionHumanVehicleCabin.IPilot = context.params;
  return prepare(context, yoke, instrument, throttle, {
    scan: "instrumentScan",
    stroke: "adjustThrottle",
  });
}
