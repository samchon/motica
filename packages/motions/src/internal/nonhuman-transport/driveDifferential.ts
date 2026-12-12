import type {
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieVehicleDifferential,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "./refuseVehicleDrive";

import { admitVehicleRadius } from "./vehicleAdmission";
import type { IVehicleRide } from "./vehicleRide";
import {
  prepareVehicleWheels,
  type IPreparedVehicleWheels,
} from "./vehicleWheels";

/**
 * A wheelchair or a pram on a trajectory: its root on the path and its wheels
 * rolling their own paths about the driven axle's turn centre.
 */
export function driveDifferential<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.IProps<Link>,
  vehicle: IAutoMovieVehicleDifferential<Link>,
): IVehicleRide<Link> | VehicleDriveRefusal {
  const refused: VehicleDriveRefusal | null =
    admitVehicleRadius(vehicle.rear, props.trajectory);
  if (refused !== null) return refused;
  const wheels: IPreparedVehicleWheels<Link> = prepareVehicleWheels(
    props.entity,
    vehicle.wheels,
    vehicle.rear,
    props.trajectory,
  );
  return {
    pose: (
      state: IAutoMovieMotionTrajectory.IState,
      t: number,
    ): IAutoMovieMotionPose<Link> => {
      // The pose's travels are keyed by link, as its contract states them.
      const travels: Partial<Record<Link, number>> = {};
      for (const spin of wheels.spins(wheels.sample(t, state)))
        travels[spin.link] = spin.degrees;
      return {
        root: {
          position: state.placement.translation,
          rotation: state.placement.rotation,
        },
        links: {},
        travels,
      };
    },
    cycles: wheels.cycles,
    instants: [],
    analytic: true,
    settles: true,
  };
}
