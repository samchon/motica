import {
  AutoMovieEngineMotionBallistic,
  AutoMovieEnginePhysicalProjectile,
} from "@automovie/engine";

import type { IFractureSupport } from "./IFractureSupport";

/** Read the first contact before the end of the common vertical path. */
export function checkFractureFloor(
  flight: AutoMovieEngineMotionBallistic.IFlightLeg,
  floor: IFractureSupport["floor"],
): ReturnType<typeof AutoMovieEnginePhysicalProjectile.firstPlaneContact> {
  return AutoMovieEnginePhysicalProjectile.firstPlaneContact(flight, [floor], {
    window: flight.interval,
  });
}
