import { AutoMovieEngineMotionSuspension } from "@automovie/engine";
import type {
  IAutoMovieMotionSuspension,
  IAutoMovieMotionTrajectory,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "../refuseVehicleDrive";

/**
 * Prepare the sprung body under the chassis's acceleration: along the
 * chassis's forward the speed's gain, across it the centripetal `v² κ`,
 * both flipped on a reversed stretch where the chassis faces against its
 * travel. The trajectory's knots are the acceleration's breaks, so the
 * oscillator is exact on its piecewise-smooth drive.
 */
export function prepareVehicleRideSpring(
  suspension: IAutoMovieVehicle.ISuspension,
  trajectory: IAutoMovieMotionTrajectory.IPlan,
):
  | IAutoMovieMotionSuspension.IPrepared
  | VehicleDriveRefusal {
  const prepared: IAutoMovieMotionSuspension.IResult =
    AutoMovieEngineMotionSuspension.prepare({
      acceleration: (t: number): IAutoMovieVector3 => {
        const state: IAutoMovieMotionTrajectory.IState = trajectory.at(t);
        const sign: number = state.reverse ? -1 : 1;
        return {
          x: sign * state.speed * state.speed * state.curvature,
          y: 0,
          z: sign * state.acceleration,
        };
      },
      pitch: suspension.pitch,
      roll: suspension.roll,
      heave: suspension.heave,
      start: trajectory.knots[0]!,
      end: trajectory.knots.at(-1)!,
      breaks: trajectory.knots,
    });
  if (prepared.success) return prepared.value;
  return {
    success: false,
    value: null,
    errors: prepared.errors.map((error) => ({
      ...error,
      path: `$input.vehicle.suspension.${error.path.slice("$input.".length)}`,
      feasible: null,
    })),
  };
}
