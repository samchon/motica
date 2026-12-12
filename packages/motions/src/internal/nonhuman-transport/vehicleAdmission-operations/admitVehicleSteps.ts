import type {
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

/**
 * A curvature step taken at speed: the steering, fork and lean would jump
 * at an instant, which no driver or rider does (G12). A step at rest is a
 * standing turn of the wheel and passes.
 */
export function admitVehicleSteps(
  trajectory: IAutoMovieMotionTrajectory.IPlan,
): VehicleDriveRefusal | null {
  for (const step of trajectory.steps)
    if (step.speed > 0)
      return refuseVehicleDriveError({
        axis: step.field,
        value: step.after - step.before,
        feasible: { kind: "range", minimum: 0, maximum: 0, unit: "1/m" },
        reason: `the trajectory's curvature steps from ${step.before} to ${step.after} 1/m at ${step.time} s at ${step.speed} m/s, so the steering would jump`,
        fix: "join the legs by a clothoid leg, or give the trajectory a transition length",
      });
  return null;
}
