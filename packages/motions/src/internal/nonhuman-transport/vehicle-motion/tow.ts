import {
  AutoMovieEngineMotionFrame,
  AutoMovieEngineMotionTrajectory,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionPose,
  IAutoMovieMotionVehicleDrive,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieVehicle,
} from "@automovie/interface";

import { refuseVehicleDriveError, type VehicleDriveRefusal } from "../refuseVehicleDrive";

import { admitVehicleLinks } from "../vehicleAdmission";
import {
  prepareVehicleWheelTravel,
  readVehicleWheelRestFrames,
} from "../vehicleWheels";
import { DEGREES } from "./tow-operations/DEGREES";
import type { ILift } from "./tow-operations/ILift";
import type { IWheelOffset } from "./tow-operations/IWheelOffset";
import { axis } from "./tow-operations/axis";
import { refuse } from "./tow-operations/refuse";
import { roles } from "./tow-operations/roles";

/**
 * Trail a towed vehicle behind the entity that draws it: a cart behind a
 * horse, a trailer behind a car, a limber behind a gun team.
 *
 * The coupling stays on the leader's `site` and every axle rolls without
 * sideways slip, so the drawbar swings toward the site's path as a tractrix
 * (the engine's closed form on a straight or an arc,
 * `AutoMovieEngineMotionVehicle.tow`), integrated behind a leader on any
 * path. A two-wheeled cart pitches about its axle to keep the coupling on a
 * site that rises or falls; a four-wheeled wagon's front axle turns on its
 * pivot with the drawbar, and a drawbar hinge, when the sheet names one,
 * takes up the site's height. Each wheel spins by its own path over its
 * radius. The vehicle starts straight behind the leader at `from` and holds
 * its last pose after `to`; the ground under it is the height of the leader's
 * root origin.
 *
 * @example
 *   const result = AutoMovieMotionVehicle.tow({
 *     entity: AutoMovieEngineEntity.fromModel(cart),
 *     vehicle: AutoMovieArchetypeCart.towed(cart),
 *     leader: AutoMovieEngineEntity.reader(horsePlan),
 *     site: "hitch",
 *     from: 0,
 *     to: 12,
 *   });
 *   if (result.success) result.value.pose(6);
 *
 * @param props The towed entity, its sheet, the leader, its site and the
 *   window.
 * @returns The towed vehicle's plan, or the first refusal: a sheet link the
 *   rig lacks or of the wrong joint type; a window that ends before it
 *   begins; a coupling not ahead of its axle or a front pivot not ahead of
 *   the rear axle; a site higher or lower above the ground than the drawbar
 *   reaches; or a path that turns the front axle past its lock.
 */
export function tow<Link extends string>(
  props: IAutoMovieMotionVehicleDrive.ITowProps<Link>,
): IAutoMovieMotionVehicleDrive.IResult<Link> {
  const sheet: IAutoMovieVehicle.ITowed<Link> = props.vehicle;
  const front: IAutoMovieVehicle.ITowedFront<Link> | undefined = sheet.front;
  const linked: VehicleDriveRefusal | null =
    admitVehicleLinks(props.entity, roles(sheet));
  if (linked !== null) return linked;
  if (props.end <= props.start)
    return refuse(
      "end",
      props.end,
      "the tow ends before it begins",
      "end the tow after it begins",
    );

  // The lever from the pivot (the front axle, or the only axle) to the coupling.
  const pivot: IAutoMovieVector3 = front?.pivot ?? sheet.axle;
  const lever: { y: number; z: number } = {
    y: sheet.coupling.y - pivot.y,
    z: sheet.coupling.z - pivot.z,
  };
  if (lever.z <= 0)
    return refuse(
      "vehicle.coupling",
      sheet.coupling.z,
      "the coupling does not lie ahead of the axle that carries it",
      "put the coupling ahead of its axle, on the vehicle's centreline",
    );
  const body: number = front === undefined ? 0 : pivot.z - sheet.axle.z;
  if (front !== undefined && body <= 0)
    return refuse(
      "vehicle.front.pivot",
      front.pivot.z,
      "the front axle does not lie ahead of the rear axle",
      "put the front pivot ahead of the rear axle",
    );
  const radius: number = Math.hypot(lever.y, lever.z);
  const rest: number = Math.atan2(lever.y, lever.z);
  const free: boolean = front === undefined || front.pitch !== undefined;
  function place(link: Link): number {
    return props.entity.rig.bones.findIndex(
      (bone: IAutoMovieEntity<Link>["rig"]["bones"][number]): boolean =>
        bone.bone === link,
    );
  }

  // The leader's site, its ground (the root's origin) and their velocities.
  const scope: IAutoMovieMotionEntityReader.IScope = {
    actor: props.leader.entity,
    reader: (): IAutoMovieMotionEntityReader => props.leader,
  };
  const hitchFrame: (t: number) => IAutoMovieRigidTransform =
    props.leader.site(props.site);
  function hitch(t: number): IAutoMovieVector3 {
    return hitchFrame(t).position;
  }
  function ground(t: number): number {
    return props.leader.root(t).position.y;
  }
  const siteTarget = {
    type: "site",
    entity: props.leader.entity,
    site: props.site,
  } as const;
  const rootTarget = {
    type: "root",
    entity: props.leader.entity,
  } as const;
  const siteRate: ReturnType<
    ReturnType<typeof AutoMovieEngineMotionFrame.prepareSample>
  > = AutoMovieEngineMotionFrame.prepareSample(scope, siteTarget)(siteTarget);
  const rootRate: ReturnType<
    ReturnType<typeof AutoMovieEngineMotionFrame.prepareSample>
  > = AutoMovieEngineMotionFrame.prepareSample(scope, rootTarget)(rootTarget);

  // Whether a site at this height stands within the drawbar's length of the
  // pivot's height, where the lever has a horizontal reach.
  function reaches(height: number, floor: number): boolean {
    return !free || Math.abs(height - floor - pivot.y) < radius;
  }

  // The lever's horizontal reach and its turn from rest at a site's height.
  function lift(height: number, floor: number): ILift {
    if (!free) return { reach: lever.z, pitch: 0, climb: 0 };
    const vertical: number = height - floor - pivot.y;
    const ratio: number = vertical / radius;
    const reach: number = radius * Math.sqrt((1 - ratio) * (1 + ratio));
    return {
      reach,
      pitch: rest - Math.atan2(vertical, reach),
      climb: -vertical / reach,
    };
  }

  // The wheels' lateral offsets from their axle's centre, in the root's frame.
  const frames = readVehicleWheelRestFrames(props.entity);
  const headings: number = front === undefined ? 1 : 2;
  const rear: readonly IWheelOffset<Link>[] = sheet.wheels.map(
    (wheel: IAutoMovieVehicle.IWheel<Link>, i: number): IWheelOffset<Link> => {
      const at: number = place(wheel.spin);
      return {
        wheel,
        offset: frames[at]!.translation.x - sheet.axle.x,
        travel: prepareVehicleWheelTravel(props.entity.rig.bones[at]!.joint),
        slot: headings + i,
      };
    },
  );
  const fore: readonly IWheelOffset<Link>[] = (front?.wheels ?? []).map(
    (wheel: IAutoMovieVehicle.IWheel<Link>, i: number): IWheelOffset<Link> => {
      const at: number = place(wheel.spin);
      return {
        wheel,
        offset: frames[at]!.translation.x - pivot.x,
        travel: prepareVehicleWheelTravel(props.entity.rig.bones[at]!.joint),
        slot: headings + rear.length + i,
      };
    },
  );
  const wheels: readonly IWheelOffset<Link>[] = [...rear, ...fore];
  // The drawbar hinge's axis in the root's frame: its sign along `X` says
  // which way a positive value lifts the coupling.
  const hinge: number =
    front?.pitch === undefined
      ? 1
      : Math.sign(
          AutoMovieEngineQuaternion.rotateVector(
            frames[place(front.pitch)]!.rotation,
            axis(props.entity.rig.bones[place(front.pitch)]!.joint),
          ).x,
        );
  if (hinge === 0)
    return refuse(
      "vehicle.front.pitch",
      front!.pitch,
      "the drawbar hinge does not turn about the vehicle's sideways axis",
      "name a drawbar hinge whose axis runs across the vehicle",
    );

  const start: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    props.leader.root(props.start).rotation,
    { x: 0, y: 0, z: 1 },
  );
  const yaw: number = Math.atan2(start.x, start.z);
  // The first second the integration met the site out of the drawbar's reach.
  let outside: number = Infinity;
  const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
    AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
      f: (
        t: number,
        x: readonly number[],
      ): IAutoMovieIntegrateMotionTrajectory.IRate => {
        const v: IAutoMovieVector3 = siteRate(t).velocity;
        const rise: number = rootRate(t).velocity.y;
        const height: number = hitch(t).y;
        const floor: number = ground(t);
        // Out of reach the lever has no rate. Admission refuses at the first
        // such second, so the integration only has to end.
        if (!reaches(height, floor)) {
          outside = Math.min(outside, t);
          return { dx: x.map((): number => 0) };
        }
        const lifted: ILift = lift(height, floor);
        const reachRate: number = lifted.climb * (v.y - rise);
        const theta: number = x[0]!;
        const sin: number = Math.sin(theta);
        const cos: number = Math.cos(theta);
        const turn: number = (v.x * cos - v.z * sin) / lifted.reach;
        // The pivot's speed along the drawbar: the site's, less the reach's change.
        const along: number = v.x * sin + v.z * cos - reachRate;
        const rates: number[] = [turn];
        if (front === undefined) {
          for (const each of rear) rates.push(along - each.offset * turn);
          return { dx: rates };
        }
        const px: number = v.x - reachRate * sin - lifted.reach * turn * cos;
        const pz: number = v.z - reachRate * cos + lifted.reach * turn * sin;
        const phi: number = x[1]!;
        const bodyTurn: number =
          (px * Math.cos(phi) - pz * Math.sin(phi)) / body;
        const bodySpeed: number = px * Math.sin(phi) + pz * Math.cos(phi);
        rates.push(bodyTurn);
        for (const each of rear) rates.push(bodySpeed - each.offset * bodyTurn);
        for (const each of fore) rates.push(along - each.offset * turn);
        return { dx: rates };
      },
      x0: [
        ...Array.from({ length: headings }, (): number => yaw),
        ...rear.map((): number => 0),
        ...fore.map((): number => 0),
      ],
      start: props.start,
      end: props.end,
    }).value;

  // Every knot and every rate reached the site, and every knot kept the front
  // axle within its lock.
  for (const knot of trajectory.times)
    if (!reaches(hitch(knot).y, ground(knot))) outside = Math.min(outside, knot);
  if (outside !== Infinity)
    return refuse(
      "site",
      outside,
      `the coupling cannot reach ${props.site} at ${outside} s: the site stands higher or lower above the ground than the drawbar is long`,
      "draw the vehicle from a site within its drawbar's reach",
    );
  let most: number = 0;
  if (front !== undefined)
    for (const knot of trajectory.times) {
      const x: readonly number[] = trajectory.at(knot).x;
      most = Math.max(most, Math.abs(x[0]! - x[1]!) * DEGREES);
    }
  if (front !== undefined && most > front.lock)
    return refuseVehicleDriveError({
      axis: "vehicle.front.lock",
      value: most,
      feasible: { kind: "range", minimum: 0, maximum: front.lock, unit: "deg" },
      reason: `the leader's path turns the front axle ${most} degrees, past its ${front.lock} degree lock`,
      fix: "lead the vehicle on wider turns",
    });

  const heading: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const pitching: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
  function pose(time: number): IAutoMovieMotionPose<Link> {
    const t: number = Math.min(props.end, Math.max(props.start, time));
    const x: readonly number[] = trajectory.at(t).x;
    const point: IAutoMovieVector3 = hitch(t);
    const floor: number = ground(t);
    const lifted: ILift = lift(point.y, floor);
    const theta: number = x[0]!;
    const phi: number = front === undefined ? theta : x[1]!;
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      heading(phi * DEGREES),
      pitching(front === undefined ? lifted.pitch * DEGREES : 0),
    );
    const world: IAutoMovieVector3 = {
      x: point.x - Math.sin(theta) * lifted.reach,
      y: floor + pivot.y,
      z: point.z - Math.cos(theta) * lifted.reach,
    };
    const travels: Partial<Record<Link, number>> = {};
    for (const each of wheels)
      travels[each.wheel.spin] = each.travel(
        (x[each.slot]! / each.wheel.radius) * DEGREES,
      );
    if (front !== undefined) {
      travels[front.turn] = (theta - phi) * DEGREES;
      if (front.pitch !== undefined)
        travels[front.pitch] = (lifted.pitch / hinge) * DEGREES;
    }
    const root: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(
        world,
        AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
      ),
      rotation,
    };
    return { root, links: {}, travels };
  }
  const plan: IAutoMovieMotionEntityPlan<Link> = {
    entity: props.entity,
    start: props.start,
    end: props.end,
    pose,
    rate: (): null => null,
    cycles: [],
    instants: [],
  };
  return { success: true, value: plan };
}
