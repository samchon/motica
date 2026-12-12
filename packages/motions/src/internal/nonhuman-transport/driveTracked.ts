import {
  AutoMovieEngineMotionConveyor,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionVehicle,
  AutoMovieEngineSwingTwistBasis,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieJoint,
  IAutoMovieMotionConveyor,
  IAutoMovieMotionCycle,
  IAutoMovieMotionPose,
  IAutoMovieMotionTrajectory,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieTransform,
  IAutoMovieVehicle,
  IAutoMovieVehicleTracked,
} from "@automovie/interface";


import { refuseVehicleDrive, type VehicleDriveRefusal } from "./refuseVehicleDrive";
import type { ITrackedBelt } from "./tracked-drive/ITrackedBelt";
import type { ITrackedLink } from "./tracked-drive/ITrackedLink";
import type { ITrackedSpin } from "./tracked-drive/ITrackedSpin";
import { TRACKED_BELT_AXIS } from "./tracked-drive/TRACKED_BELT_AXIS";
import { TRACKED_GEOMETRY_EPSILON } from "./tracked-drive/TRACKED_GEOMETRY_EPSILON";
import { TRACKED_STRAIGHT_FACTORS } from "./tracked-drive/TRACKED_STRAIGHT_FACTORS";
import { isTrackedBeltPath } from "./tracked-drive/isTrackedBeltPath";
import { prepareTrackedBelt } from "./tracked-drive/prepareTrackedBelt";
import { readTrackedAxialSign } from "./tracked-drive/readTrackedAxialSign";
import { admitVehicleRadius } from "./vehicleAdmission";
import type { IVehicleRide } from "./vehicleRide";
import {
  prepareVehicleBeltRolls,
  prepareVehicleRollGrid,
  type IPreparedVehicleBeltRolls,
  type IPreparedVehicleRollDistance,
  type IPreparedVehicleRollGrid,
  type IVehicleRollGridInput,
  type IVehicleRollSample,
} from "./vehicleRoll";
import {
  prepareVehicleWheelTravel,
  readVehicleWheelRestFrames,
} from "./vehicleWheels";

/** Two independently driven bands in the chassis's rest frame. */
export function driveTracked<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.IProps<Link>,
  vehicle: IAutoMovieVehicleTracked<Link>,
): IVehicleRide<Link> | VehicleDriveRefusal {
  const { entity, trajectory }: IAutoMovieMotionVehicleDrive.IProps<Link> = props;
  const { belts, rear, track, wheels }: IAutoMovieVehicleTracked<Link> = vehicle;
  if (rear < 0)
    return refuseVehicleDrive("vehicle.rear", rear, "give a nonnegative rear offset");
  if (track <= 0)
    return refuseVehicleDrive("vehicle.track", track, "give positive belt spacing");
  const radius: VehicleDriveRefusal | null =
    admitVehicleRadius(rear, trajectory);
  if (radius !== null) return radius;

  const left: number = belts[0].path[0]?.x ?? 0;
  const right: number = belts[1].path[0]?.x ?? 0;
  const middle: number = (left + right) / 2;
  const centreRate: (curvature: number) => number =
    AutoMovieEngineMotionVehicle.prepareRate({
      rear,
      position: { x: 0, y: 0, z: -rear },
    });
  const differential: ReturnType<typeof AutoMovieEngineMotionVehicle.prepareTracked> =
    AutoMovieEngineMotionVehicle.prepareTracked({ track });
  const grid: IPreparedVehicleRollGrid = prepareVehicleRollGrid(trajectory);
  const rest: readonly IAutoMovieTransform[] = readVehicleWheelRestFrames(
    entity,
  );
  const links: ReadonlyMap<Link, ITrackedLink<Link>> = new Map(
    entity.rig.bones.map(
      (
        bone: IAutoMovieArticulatedRig.IBone<Link>,
        index: number,
      ): [Link, ITrackedLink<Link>] => [bone.bone, { bone, rest: rest[index]! }],
    ),
  );
  const driven: Set<Link> = new Set(
    wheels.map((wheel: IAutoMovieVehicle.IWheel<Link>): Link => wheel.spin),
  );
  const bands: ITrackedBelt<Link>[] = [];
  for (const [index, belt] of belts.entries()) {
    const field: string = "vehicle.belts[" + index + "]";
    const plane: number = index === 0 ? left : right;
    if (!isTrackedBeltPath(belt.path, plane))
      return refuseVehicleDrive(
        field + ".path",
        belt.path.length,
        "give a nondegenerate closed path in the belt plane running forward on top",
      );
    const conveyor: IAutoMovieMotionConveyor.IResult =
      AutoMovieEngineMotionConveyor.prepare({
        path: belt.path,
        orientation: { type: "tangent", axis: TRACKED_BELT_AXIS },
        // The belt's displacement is its travel.
        travel: (displacement: number): number => displacement,
      });
    if (!conveyor.success)
      return {
        success: false,
        value: null,
        errors: conveyor.errors.map((error) => ({
          ...error,
          path: `$input.${field}.${error.path.slice("$input.".length)}`,
          feasible: null,
        })),
      };
    const band: ITrackedBelt<Link> | VehicleDriveRefusal =
      prepareTrackedBelt({
        belt,
        field,
        conveyor: conveyor.value,
        links,
        driven,
      });
    if ("success" in band) return band;
    bands.push(band);
  }
  if (Math.abs(left - right - track) > TRACKED_GEOMETRY_EPSILON)
    return refuseVehicleDrive(
      "vehicle.track",
      track,
      "match the lateral distance from the right belt plane to the left belt plane",
    );

  const spins: ITrackedSpin<Link>[] = [];
  for (const [i, wheel] of wheels.entries()) {
    const field: string = "vehicle.wheels[" + i + "]";
    const link: ITrackedLink<Link> = links.get(wheel.spin)!;
    const joint: IAutoMovieJoint = link.bone.joint;
    if (joint.type !== "continuous" && joint.type !== "revolute")
      return refuseVehicleDrive(field + ".spin", 0, "name a turning wheel joint");
    const sign: number = readTrackedAxialSign(link.rest, joint.axis);
    const x: number = link.rest.translation.x;
    if (
      sign === 0 ||
      x === middle ||
      joint.coupling !== undefined ||
      joint.interlock !== undefined ||
      (joint.type === "revolute" && joint.limit.max - joint.limit.min < 360)
    )
      return refuseVehicleDrive(
        field + ".spin",
        0,
        "give each wheel an independent full-turn joint on one belt side, parallel to the belt axis",
      );
    if (wheel.radius <= 0)
      return refuseVehicleDrive(field + ".radius", wheel.radius, "give a positive wheel radius");
    const side: 0 | 1 = x > middle ? 0 : 1;
    spins.push({
      link: wheel.spin,
      side,
      degreesPerMetre: (sign * AutoMovieEngineSwingTwistBasis.DEG) / wheel.radius,
      travel: prepareVehicleWheelTravel(joint),
      circumference: 2 * Math.PI * wheel.radius,
    });
  }

  function factors(
    state: IVehicleRollGridInput,
  ): AutoMovieEngineMotionVehicle.IBelts {
    if (state.curvature === 0) return TRACKED_STRAIGHT_FACTORS;
    // Progress carries the direction of travel. Express yaw in the same
    // basis, then use the track kernel for each belt's signed contribution.
    const curvature: number = state.reverse
      ? -state.curvature
      : state.curvature;
    const run: number = Math.hypot(1, state.grade);
    const yaw: number = curvature / run;
    const centre: number = Math.hypot(centreRate(curvature), state.grade) / run;
    const along: number = centre - middle * yaw;
    const belt: AutoMovieEngineMotionVehicle.IBelts = differential({
      speed: 0,
      curvature: 0,
      yaw: yaw * AutoMovieEngineSwingTwistBasis.DEG,
    });
    belt.left = along + belt.left;
    belt.right = along + belt.right;
    return belt;
  }
  const rolls: IPreparedVehicleBeltRolls = prepareVehicleBeltRolls(
    grid,
    factors,
  );

  return {
    pose: (
      state: IAutoMovieMotionTrajectory.IState,
      t: number,
    ): IAutoMovieMotionPose<Link> => {
      const travels: Partial<Record<Link, number>> = {};
      const sample: IVehicleRollSample = grid.sample(t, state);
      const displacement: readonly [number, number] = rolls.rollAtSample(sample);
      for (const [i, band] of bands.entries()) band.write(displacement[i]!, travels);
      for (const spin of spins)
        travels[spin.link] = spin.travel(
          spin.degreesPerMetre * displacement[spin.side]!,
        );
      return {
        root: {
          position: state.placement.translation,
          rotation: state.placement.rotation,
        },
        links: {},
        travels,
      };
    },
    cycles: spins.map((spin: ITrackedSpin<Link>): IAutoMovieMotionCycle => {
      const covered: IPreparedVehicleRollDistance = rolls.covered[spin.side];
      return AutoMovieEngineMotionCycle.prepareFromTurns({
        name: "spin:" + spin.link,
        turns: (t: number): number => covered.at(t) / spin.circumference,
        period: (t: number): number => {
          const speed: number = covered.rate(t);
          return speed === 0 ? Infinity : spin.circumference / speed;
        },
        when: (turns: number): number => covered.when(turns * spin.circumference),
      });
    }),
    instants: [],
    analytic: true,
    settles: true,
  };
}
