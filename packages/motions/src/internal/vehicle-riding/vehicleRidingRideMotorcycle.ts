import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { handlebarRide } from "./handlebarRide";

/**
 * Carry the astride entry with soles already on the seat's rigid pegs.
 * Reach its moving bar grips. The carrier includes cornering lean, as in Jolt's
 * MotorcycleController (MIT, 7f019b736a52c6ab2585583d588308cd50615292).
 */
export function vehicleRidingRideMotorcycle(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IHandlebarRide>,
): ReturnType<typeof handlebarRide> {
  return handlebarRide(context, "astride");
}
