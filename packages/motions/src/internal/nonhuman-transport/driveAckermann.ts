import {
  AutoMovieEngineMotionVehicle,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionPose,
  IAutoMovieMotionSuspension,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicle,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVehicle,
  IAutoMovieVehicleAckermann,
} from "@automovie/interface";

import type { VehicleDriveRefusal } from "./refuseVehicleDrive";

import type { IAxle } from "./driveAckermann-operations/IAxle";
import type { IPedal } from "./driveAckermann-operations/IPedal";
import { prepareLoad } from "./driveAckermann-operations/prepareLoad";
import { preparePress } from "./driveAckermann-operations/preparePress";
import { prepareVehicleSlides } from "./prepareVehicleSlides";
import { admitVehicleLock, admitVehicleSteps } from "./vehicleAdmission";
import {
  prepareVehicleRideSpring,
  readVehicleFittedRide,
  type IVehicleRide,
  type VehicleFittedRide,
} from "./vehicleRide";
import {
  prepareVehicleWheels,
  type IPreparedVehicleWheels,
} from "./vehicleWheels";

/**
 * A car on a trajectory: its steered column and knuckles, rolling wheels, a body
 * fitted on its tyres and sprung under its acceleration, and pedals pressed by
 * the acceleration the driver asks for.
 *
 * The column is the bicycle model's Ackermann angle times the steering ratio;
 * uncoupled knuckles take their own wheel's angle and coupled ones are left to
 * their coupling. The driver asks for the speed's gain plus the road load
 * (SAE J1263's coast-down model), so the accelerator holds a speed, a loss
 * within the road load is a lift-off with both pedals released, and the brake
 * answers only a loss beyond it. Standing still, each pedal takes its hold.
 */
export function driveAckermann<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.IProps<Link>,
  vehicle: IAutoMovieVehicleAckermann<Link>,
): IVehicleRide<Link> | VehicleDriveRefusal {
  const trajectory: IAutoMovieMotionTrajectory.IPlan = props.trajectory;
  const errors: IAutoMovieMotionVehicleDrive.IError[] = [
    ...(admitVehicleLock(vehicle, trajectory)?.errors ?? []),
    ...(admitVehicleSteps(trajectory)?.errors ?? []),
  ];
  if (errors.length > 0) return { success: false, value: null, errors };
  const slides = props.slips?.length
    ? prepareVehicleSlides(vehicle, trajectory, props.slips)
    : undefined;
  if (slides && "success" in slides) return slides;
  const yaw =
    slides && AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const wheels: IPreparedVehicleWheels<Link> = prepareVehicleWheels(
    props.entity,
    vehicle.wheels,
    vehicle.rear,
    trajectory,
    slides,
  );
  const coupled: string[] = props.entity.rig.bones
    .filter(
      (bone: (typeof props.entity.rig.bones)[number]): boolean =>
        (bone.joint.type === "revolute" ||
          bone.joint.type === "continuous" ||
          bone.joint.type === "prismatic") &&
        bone.joint.coupling !== undefined,
    )
    .map((bone: (typeof props.entity.rig.bones)[number]): string => bone.bone);
  // Each wheel's place of contact at rest, found once by its spin link, the
  // knuckle the lock leaves to its own angle on the side of the vehicle it
  // sits, and its strut.
  const axles: IAxle<Link>[] = vehicle.wheels.map(
    (wheel: IAutoMovieVehicle.IWheel<Link>): IAxle<Link> => {
      const centre: IAutoMovieVector3 =
        wheels.frames[
          props.entity.rig.bones.findIndex(
            (bone: (typeof props.entity.rig.bones)[number]): boolean =>
              bone.bone === wheel.spin,
          )
        ]!.translation;
      return {
        contact: { x: centre.x, y: centre.y - wheel.radius, z: centre.z },
        knuckle:
          wheel.steer !== undefined && !coupled.includes(wheel.steer)
            ? { link: wheel.steer, left: centre.x > 0 }
            : undefined,
        strut: wheel.strut,
      };
    },
  );
  const load: (speed: number) => number = prepareLoad(vehicle);
  const bicycle: ReturnType<
    typeof AutoMovieEngineMotionVehicle.prepareAckermann
  > = AutoMovieEngineMotionVehicle.prepareAckermann({
    wheelbase: vehicle.wheelbase,
    track: vehicle.track,
    rear: vehicle.rear,
  });
  const accelerator: IPedal<Link> | null =
    vehicle.accelerator === undefined
      ? null
      : {
          link: vehicle.accelerator.link,
          press: preparePress(vehicle.accelerator),
        };
  const brake: IPedal<Link> | null =
    vehicle.brake === undefined
      ? null
      : { link: vehicle.brake.link, press: preparePress(vehicle.brake) };
  const fit: VehicleFittedRide | VehicleDriveRefusal | null =
    props.surface === undefined
      ? null
      : readVehicleFittedRide(
          props.surface,
          trajectory,
          axles.map((axle: IAxle<Link>): IAutoMovieVector3 => axle.contact),
          axles.some((axle: IAxle<Link>): boolean => axle.strut !== undefined)
            ? "residuals"
            : "placement",
        );
  if (fit !== null && "success" in fit) return fit;
  const sprung:
    | IAutoMovieMotionSuspension.IPrepared
    | null
    | VehicleDriveRefusal =
    vehicle.suspension === undefined
      ? null
      : prepareVehicleRideSpring(vehicle.suspension, trajectory);
  if (sprung !== null && "success" in sprung) return sprung;
  return {
    pose: (
      state: IAutoMovieMotionTrajectory.IState,
      t: number,
    ): IAutoMovieMotionPose<Link> => {
      // The chassis and struts use the same support fit at this time.
      const supported: ReturnType<VehicleFittedRide> | undefined = fit?.(
        state,
        t,
      );
      const placement: IAutoMovieTransform =
        supported?.placement ?? state.placement;
      const slide = slides?.frame(state.distance);
      const base: IAutoMovieRigidTransform = {
        position: placement.translation,
        rotation:
          slide && slide.angle !== 0 && yaw
            ? AutoMovieEngineQuaternion.multiply(
                placement.rotation,
                yaw(slide.angle),
              )
            : placement.rotation,
      };
      const offset: IAutoMovieTransform | undefined = sprung?.sample(t).offset;
      const root: IAutoMovieRigidTransform =
        offset === undefined
          ? base
          : AutoMovieEngineRigidTransform.prepareCompose(base)({
              position: offset.translation,
              rotation: offset.rotation,
            });
      // The pose's travels are keyed by link, as its contract states them.
      const travels: Partial<Record<Link, number>> = {};
      for (const spin of wheels.spins(wheels.sample(t, state)))
        travels[spin.link] = spin.degrees;
      // The lock admitted every bend, so the geometry admits every state.
      const steering = bicycle(state);
      if (!steering.success) throw new RangeError(steering.errors[0]!.reason);
      const steer: IAutoMovieMotionVehicle.ISteer = steering.value;
      travels[vehicle.column] =
        vehicle.ratio * (steer.mean + (slide?.mean ?? 0));
      for (const axle of axles)
        if (axle.knuckle !== undefined)
          travels[axle.knuckle.link] = axle.knuckle.left
            ? steer.left + (slide?.left ?? 0)
            : steer.right + (slide?.right ?? 0);
      // The fit's residuals follow the contacts, which are the axles' order.
      const residuals: readonly number[] | undefined = supported?.residuals;
      if (residuals !== undefined)
        axles.forEach((axle: IAxle<Link>, i: number): void => {
          if (axle.strut !== undefined) travels[axle.strut] = residuals[i]!;
        });
      const gain: number = state.acceleration + load(state.speed);
      const standing: boolean = state.speed === 0 && state.acceleration === 0;
      if (accelerator !== null)
        travels[accelerator.link] = accelerator.press(gain, standing);
      if (brake !== null) travels[brake.link] = brake.press(-gain, standing);
      return { root, links: {}, travels };
    },
    cycles: wheels.cycles,
    instants: [],
    analytic: fit === null && sprung === null && slides === undefined,
    settles: sprung === null,
  };
}
