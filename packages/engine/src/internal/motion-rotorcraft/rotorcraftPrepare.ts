import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionRotorcraft } from "../../motion/AutoMovieEngineMotionRotorcraft";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { prepareRotorcraftVariableArc } from "../rotorcraft-motion/prepareRotorcraftVariableArc";
import { isBalancedQuad } from "./isBalancedQuad";

/**
 * Prepares a fixed-heading hover or one cubic quadrotor flight arc.
 */
export function rotorcraftPrepare(
  props: AutoMovieEngineMotionRotorcraft.IProps,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionRotorcraft.IPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionRotorcraft.RefusalKind> {
  const { waypoints, rotors, mass, inertia, tilt }: AutoMovieEngineMotionRotorcraft.IProps = props;
  if (waypoints.length < 2)
    return refuseKernel(
      "waypoints",
      "waypoints",
      waypoints.length,
      "Give at least two waypoints.",
      { minimum: 2, unit: "waypoints" },
    );
  const first: AutoMovieEngineMotionRotorcraft.IWaypoint = waypoints[0]!;
  if (first.time !== 0)
    return refuseKernel(
      "waypoints",
      "waypoints[0].time",
      first.time,
      "Start the plan at zero.",
      { minimum: 0, maximum: 0, unit: "s" },
    );
  if (tilt <= 0 || tilt >= 90)
    return refuseKernel(
      "tilt",
      "tilt",
      tilt,
      "Use a tilt limit in (0, 90) degrees.",
    );
  if (mass <= 0)
    return refuseKernel("thrust", "mass", mass, "Give a positive mass.");
  const moment: number = Math.min(inertia.x, inertia.y, inertia.z);
  if (moment <= 0)
    return refuseKernel(
      "rotors",
      "inertia",
      moment,
      "Give positive principal moments of inertia.",
    );

  const vector = AutoMovieEngineVector3;
  const last = waypoints[waypoints.length - 1]!;
  const velocity = vector.copy(first.velocity ?? vector.create());
  const acceleration =
    first.velocity && last.velocity && last.time > 0
      ? vector.scale(vector.subtract(last.velocity, velocity), 1 / last.time)
      : vector.create();
  const moving = first.velocity !== undefined && last.velocity !== undefined;
  const origin = vector.copy(first.position);
  const positionAt = (t: number): IAutoMovieVector3 =>
    vector.addScaled(
      vector.addScaled(origin, velocity, t),
      acceleration,
      0.5 * t * t,
    );
  const velocityAt = (t: number): IAutoMovieVector3 =>
    vector.addScaled(velocity, acceleration, t);

  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  let heading: number | undefined;
  let end: number = first.time;
  let variable: boolean = false;
  for (let i: number = 0; i < waypoints.length; ++i) {
    const point: AutoMovieEngineMotionRotorcraft.IWaypoint = waypoints[i]!;
    if (i > 0 && point.time <= end)
      return refuseKernel(
        "waypoints",
        `waypoints[${i}].time`,
        point.time,
        `Use a time greater than ${end} seconds.`,
      );
    const expected = moving ? positionAt(point.time) : origin;
    if (!vector.equals(expected, point.position)) {
      if (!moving)
        return refuseKernel(
          "waypoints",
          `waypoints[${i}].position`,
          vector.distance(expected, point.position),
          "Give both endpoint velocities for motion.",
        );
      variable = true;
    }
    if (point.velocity !== undefined) {
      const speed: number = vector.distance(
        point.velocity,
        moving ? velocityAt(point.time) : vector.create(),
      );
      if (speed !== 0) {
        if (!moving)
          return refuseKernel(
            "waypoints",
            `waypoints[${i}].velocity`,
            speed,
            "Give both endpoint velocities for motion.",
          );
        variable = true;
      }
    }
    if (point.heading !== undefined) {
      if (heading !== undefined && (point.heading - heading) % 360 !== 0)
        return refuseKernel(
          "waypoints",
          `waypoints[${i}].heading`,
          point.heading,
          "Use one heading throughout the flight.",
        );
      heading = point.heading % 360;
    }
    end = point.time;
    instants.push({ time: end, label: `waypoint${i + 1}` });
  }

  if (!isBalancedQuad(rotors))
    return refuseKernel(
      "rotors",
      "rotors",
      rotors.length,
      "Use four matched rotors on two centred arms, with opposite spins between arms.",
    );
  if (variable)
    return prepareRotorcraftVariableArc(props, instants, heading ?? 0);
  const lift = {
    ...acceleration,
    y: acceleration.y + STANDARD_GRAVITY,
  };
  const actualTilt = Math.atan2(Math.hypot(lift.x, lift.z), lift.y) * 180 / Math.PI;
  if (lift.y <= 0 || actualTilt > tilt)
    return refuseKernel("tilt", "tilt", actualTilt, "Reduce acceleration or raise the tilt limit.");
  const force = mass * vector.length(lift) / 4;
  const speed: number = Math.sqrt(force / rotors[0]!.thrust);
  const degreesPerSecond: number = (speed * 180) / Math.PI;
  const readAngles: ((t: number) => number)[] = [];
  const endAngles: number[] = [];
  for (let i: number = 0; i < rotors.length; ++i) {
    const rotor: AutoMovieEngineMotionRotorcraft.IRotor = rotors[i]!;
    if (rotor.speed < speed)
      return refuseKernel(
        "thrust",
        `rotors[${i}].speed`,
        rotor.speed,
        "Raise this rotor's speed limit or reduce the mass.",
        { minimum: speed, unit: "rad/s" },
      );
    const rate: number =
      rotor.spin === "clockwise" ? -degreesPerSecond : degreesPerSecond;
    readAngles.push((t: number): number => rate * t);
    endAngles.push(rate * end);
  }

  const yaw = (heading ?? 0) * Math.PI / 180;
  const up = vector.normalize(lift);
  const x = vector.normalize(
    vector.cross(up, {
      x: Math.sin(yaw),
      y: -(up.x * Math.sin(yaw) + up.z * Math.cos(yaw)) / up.y,
      z: Math.cos(yaw),
    }),
  );
  const rotation: IAutoMovieQuaternion = AutoMovieEngineMath.quaternionFromBasis(
    x,
    up,
    vector.cross(x, up),
  );
  const active: number[] = readAngles.map((): number => speed);
  const stopped: number[] = readAngles.map((): number => 0);
  return {
    success: true,
    value: {
      start: 0,
      end,
      instants,
      tilt: actualTilt,
      at: (t: number): IAutoMovieMotionFrameSample => ({
        transform: {
          position: positionAt(Math.max(0, Math.min(end, t))),
          rotation: AutoMovieEngineQuaternion.copy(rotation),
        },
        velocity: t < 0 || t > end ? vector.create() : velocityAt(t),
        angularVelocity: AutoMovieEngineVector3.create(),
        acceleration: t < 0 || t > end
          ? vector.create()
          : vector.copy(acceleration),
      }),
      rotors: (t: number): number[] =>
        (t < 0 || t > end ? stopped : active).slice(),
      turns: (t: number): number[] => {
        if (t <= 0) return stopped.slice();
        if (t >= end) return endAngles.slice();
        return readAngles.map((read: (t: number) => number): number => read(t));
      },
    },
  };
}
