import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "../refuseVehicleDrive";

import { readVehicleRideRate, type IVehicleRide } from "../vehicleRide";
import { prepare } from "./drive-operations/prepare";

/**
 * Plan a vehicle along a trajectory.
 *
 * Accelerator and brake demand use SAE J1263's coast-down model.
 *
 * @see https://cyclingweekly.com/fitness/training/bike-handling-techniques-improve-cornering-148960 for pedal position through a turn.
 * @see https://rowingcanada.org/uploads/2020/11/Canadian-Rowing-Model-Technique_FINAL.pdf for holding blade depth through extraction.
 */
export function drive<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.IProps<Link>,
): IAutoMovieMotionVehicleDrive.IResult<Link> {
  const ride: IVehicleRide<Link> | VehicleDriveRefusal =
    prepare(props);
  if ("success" in ride) return ride;
  const trajectory: IAutoMovieMotionTrajectory.IPlan = props.trajectory;
  const instants: IAutoMovieMotionEntityPlan.IInstant[] = [
    ...trajectory.instants.map(
      (
        instant: IAutoMovieMotionTrajectory.IPlanInstant,
      ): IAutoMovieMotionEntityPlan.IInstant => ({
        name: instant.label,
        time: instant.time,
      }),
    ),
    ...ride.instants,
  ].sort(
    (
      a: IAutoMovieMotionEntityPlan.IInstant,
      b: IAutoMovieMotionEntityPlan.IInstant,
    ): number => a.time - b.time,
  );
  return {
    success: true,
    value: {
      entity: props.entity,
      start: trajectory.knots[0]!,
      end: ride.settles ? trajectory.knots.at(-1)! : Infinity,
      pose: (t: number): IAutoMovieMotionPose<Link> => {
        if (!Number.isFinite(t))
          throw new RangeError(`Vehicle pose time must be finite, got ${t}`);
        return ride.pose(trajectory.at(t), t);
      },
      rate: ride.analytic
        ? (t: number): IAutoMovieMotionFrameSample | null =>
            readVehicleRideRate(trajectory.at(t))
        : (): null => null,
      cycles: ride.cycles,
      instants,
    },
  };
}
