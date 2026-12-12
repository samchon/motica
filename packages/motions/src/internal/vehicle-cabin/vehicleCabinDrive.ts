import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type { AutoMovieMotionHumanVehicleCabin } from "../../carrier/AutoMovieMotionHumanVehicleCabin";
import { prepare } from "./prepare";

/**
 * Follow a moving steering rim with one hand while checking a mirror and shifting.
 */
export function vehicleCabinDrive(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanVehicleCabin.IDrive>,
): ReturnType<typeof prepare> {
  const { wheel, mirror, selector }: AutoMovieMotionHumanVehicleCabin.IDrive = context.params;
  return prepare(context, wheel, mirror, selector, {
    scan: "mirrorCheck",
    stroke: "shiftGear",
  });
}
