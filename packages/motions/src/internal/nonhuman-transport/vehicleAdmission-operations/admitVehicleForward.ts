import type {
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

import { prepareField } from "./admitVehicleForward-operations/prepareField";

/**
 * A reversed stretch under a chain drive: a bicycle freewheels backward, so
 * its crank would not turn with it. The stretch is found at each knot
 * interval's middle, where the state is smooth.
 */
export function admitVehicleForward(
  trajectory: IAutoMovieMotionTrajectory.IPlan,
): VehicleDriveRefusal | null {
  const axis: (distance: number) => string = prepareField(trajectory);
  for (let i: number = 1; i < trajectory.knots.length; ++i) {
    const middle: number = (trajectory.knots[i - 1]! + trajectory.knots[i]!) / 2;
    const state: IAutoMovieMotionTrajectory.IState = trajectory.at(middle);
    if (state.reverse && state.speed > 0)
      return refuseVehicleDriveError({
        axis: axis(state.distance),
        value: 1,
        feasible: null,
        reason:
          "a chain-driven vehicle freewheels backward, so its crank does not turn with a reversed stretch",
        fix: "ride the stretch forward, or wheel the vehicle by hand",
      });
  }
  return null;
}
