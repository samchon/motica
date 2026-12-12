import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanVehicleRiding } from "../../carrier/AutoMovieMotionHumanVehicleRiding";
import { waterGlide } from "./waterGlide";

/**
 * Follow a sailboard's deck sites while taking the boom in both hands.
 * The deck stance responds to the sail's supplied pull.
 */
export function vehicleRidingWindsurf(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleRiding.IWaterGlide>,
): ReturnType<typeof waterGlide> {
  return waterGlide(context, "boomHeld");
}
