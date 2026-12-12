import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieVehicleAckermann,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

import { RADIANS } from "../../angle-units/RADIANS";

/**
 * A bend tighter than an Ackermann vehicle's lock. The least trajectory radius
 * at lock is closed form: the bicycle model's wheel at `lock / ratio`
 * degrees turns the rear axle on `wheelbase / tan`, and the root `rear`
 * ahead of it on the hypotenuse.
 */
export function admitVehicleLock(
  vehicle: IAutoMovieVehicleAckermann,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
): VehicleDriveRefusal | null {
  const most: number = (vehicle.lock / vehicle.ratio) * RADIANS;
  const least: number = Math.hypot(
    vehicle.wheelbase / Math.tan(most),
    vehicle.rear,
  );
  for (const bend of trajectory.bends)
    if (bend.radius < least)
      return refuseVehicleDriveError({
        axis: bend.radiusField,
        value: bend.radius,
        feasible: { kind: "range", minimum: least, maximum: null, unit: "m" },
        reason: `a ${bend.radius} m bend at ${bend.time} s needs more steering than the ${vehicle.lock} degree lock gives`,
        fix: "widen the bend to at least the least radius",
      });
  return null;
}
