import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { handlebarRide } from "./handlebarRide";

/**
 * Ride a seated scooter with both soles on its floorboard and the hands on
 * its moving bar grips. The rider follows the scooter's authored lean.
 */
export function vehicleRidingRideScooter(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IHandlebarRide>,
): ReturnType<typeof handlebarRide> {
  return handlebarRide(context, "seat");
}
