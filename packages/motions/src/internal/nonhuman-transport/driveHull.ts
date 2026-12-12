import type {
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieTransform,
  IAutoMovieVehicleHull,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "./refuseVehicleDrive";

import { prepareVehicleOars, type IPreparedVehicleOars } from "./vehicleOars";
import {
  readVehicleFittedRide,
  type IVehicleRide,
  type VehicleFittedRide,
} from "./vehicleRide";

/**
 * A boat on a trajectory: floated on its surface by its bottom points, its oars
 * and any sliding seats sharing the stroke.
 */
export function driveHull<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.IProps<Link>,
  vehicle: IAutoMovieVehicleHull<Link>,
): IVehicleRide<Link> | VehicleDriveRefusal {
  const trajectory: IAutoMovieMotionTrajectory.IPlan = props.trajectory;
  const start: number = trajectory.knots[0]!;
  const end: number = trajectory.end;
  const fit: VehicleFittedRide | VehicleDriveRefusal | null =
    props.surface === undefined
      ? null
      : readVehicleFittedRide(
          props.surface,
          trajectory,
          vehicle.samples,
          "placement",
        );
  if (fit !== null && "success" in fit) return fit;
  const oars: IPreparedVehicleOars<Link> | VehicleDriveRefusal | null =
    vehicle.oars === undefined
      ? null
      : prepareVehicleOars(vehicle.oars, trajectory, props.entity.rig);
  if (oars !== null && "success" in oars) return oars;
  return {
    pose: (
      state: IAutoMovieMotionTrajectory.IState,
      t: number,
    ): IAutoMovieMotionPose<Link> => {
      // The fitted endpoint holds with the trajectory.
      const placement: IAutoMovieTransform =
        fit === null
          ? state.placement
          : fit(
              state,
              Math.max(start, Math.min(t, end)),
            ).placement;
      return {
        root: { position: placement.translation, rotation: placement.rotation },
        links: {},
        travels: oars === null ? {} : oars.travels(state),
      };
    },
    cycles: oars === null ? [] : [oars.cycle],
    instants: oars === null ? [] : oars.instants,
    analytic: fit === null,
    settles: true,
  };
}
