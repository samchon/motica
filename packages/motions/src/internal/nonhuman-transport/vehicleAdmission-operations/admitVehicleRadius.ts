import type {
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

/**
 * A bend tighter than the root's distance to the axle the turn centre lies
 * on, which no turn centre on that axle's line gives.
 */
export function admitVehicleRadius(
  rear: number,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
): VehicleDriveRefusal | null {
  for (const bend of trajectory.bends)
    if (bend.radius < rear)
      return refuseVehicleDriveError({
        axis: bend.radiusField,
        value: bend.radius,
        feasible: { kind: "range", minimum: rear, maximum: null, unit: "m" },
        reason: `a ${bend.radius} m bend at ${bend.time} s is tighter than the ${rear} m from the vehicle's root to its axle`,
        fix: "widen the bend",
      });
  return null;
}
