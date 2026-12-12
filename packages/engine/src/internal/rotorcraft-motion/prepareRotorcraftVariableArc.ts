import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as V } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionRotorcraft as Rotorcraft } from "../../motion/AutoMovieEngineMotionRotorcraft";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { GRAVITY_DOWN } from "../physical-gravity/GRAVITY_DOWN";
import type { IRotorcraftAllocationRow } from "./IRotorcraftAllocationRow";
import type { IRotorcraftBlade } from "./IRotorcraftBlade";
import { ROTORCRAFT_ALLOCATION_MAX_DEPTH } from "./ROTORCRAFT_ALLOCATION_MAX_DEPTH";
import { allocateRotorcraftMoments } from "./allocateRotorcraftMoments";
import { holdRotorcraftFrame } from "./holdRotorcraftFrame";
import { matchesRotorcraftVector } from "./matchesRotorcraftVector";
import { prepareRotorcraftArcAttitude } from "./prepareRotorcraftArcAttitude";
import { prepareRotorcraftArcPhase } from "./prepareRotorcraftArcPhase";
import { refuseRotorcraftSpeed } from "./refuseRotorcraftSpeed";
import { rotorcraftThrustTilt } from "./rotorcraftThrustTilt";

/**
 * Prepare a cubic flat-output arc between its authored endpoint states.
 *
 * This is a zero-snap case of the piecewise polynomials of Mellinger and
 * Kumar (2011). The initial acceleration and constant jerk are the unique
 * solution with the given endpoint positions and velocities.
 */
export function prepareRotorcraftVariableArc(
  props: Rotorcraft.IProps,
  instants: readonly IAutoMovieMotionTrajectory.IPlanInstant[],
  heading: number,
):
  | IAutoMovieResult.ISuccess<Rotorcraft.IPlan, never>
  | IKernelRefusal<Rotorcraft.RefusalKind> {
  const { mass, inertia, rotors, waypoints }: Rotorcraft.IProps = props;
  const thrust: number = rotors[0]!.thrust;
  const last: Rotorcraft.IWaypoint = waypoints[waypoints.length - 1]!;
  const end: number = last.time;
  const origin: IAutoMovieVector3 = V.copy(waypoints[0]!.position);
  const initialVelocity: IAutoMovieVector3 = V.copy(waypoints[0]!.velocity!);
  const finalVelocity: IAutoMovieVector3 = last.velocity!;
  const chordRate: IAutoMovieVector3 = V.scale(
    V.subtract(last.position, origin),
    1 / end,
  );
  const initialAcceleration: IAutoMovieVector3 = V.scale(
    V.addScaled(
      V.addScaled(V.scale(chordRate, 6), initialVelocity, -4),
      finalVelocity,
      -2,
    ),
    1 / end,
  );
  const jerk: IAutoMovieVector3 = V.scale(
    V.addScaled(
      V.scale(V.add(initialVelocity, finalVelocity), 6),
      chordRate,
      -12,
    ),
    (1 / end) / end,
  );
  const halfJerk: IAutoMovieVector3 = V.scale(jerk, 0.5);
  const sixthJerk: IAutoMovieVector3 = V.scale(jerk, 1 / 6);
  const halfAcceleration: IAutoMovieVector3 = V.scale(initialAcceleration, 0.5);
  const positionAt = (t: number): IAutoMovieVector3 =>
    V.addScaled(
      origin,
      V.addScaled(
        initialVelocity,
        V.addScaled(halfAcceleration, sixthJerk, t),
        t,
      ),
      t,
    );
  const velocityAt = (t: number): IAutoMovieVector3 =>
    V.addScaled(
      initialVelocity,
      V.addScaled(initialAcceleration, halfJerk, t),
      t,
    );
  for (const [i, point] of waypoints.entries()) {
    const position: IAutoMovieVector3 = positionAt(point.time);
    const gap: number = V.distance(position, point.position);
    if (!matchesRotorcraftVector(position, point.position, gap))
      return refuseKernel(
        "waypoints",
        `waypoints[${i}].position`,
        gap,
        "Place the waypoint on the cubic joining the endpoint states.",
      );
    if (point.velocity !== undefined) {
      const velocity: IAutoMovieVector3 = velocityAt(point.time);
      const gap: number = V.distance(velocity, point.velocity);
      if (!matchesRotorcraftVector(velocity, point.velocity, gap))
        return refuseKernel(
          "waypoints",
          `waypoints[${i}].velocity`,
          gap,
          "Use the velocity on the cubic joining the endpoint states.",
        );
    }
  }

  const lift: IAutoMovieVector3 = V.subtract(initialAcceleration, GRAVITY_DOWN);
  const finalLift: IAutoMovieVector3 = V.addScaled(lift, jerk, end);
  const tilt: number = Math.max(
    rotorcraftThrustTilt(lift),
    rotorcraftThrustTilt(finalLift),
  );
  // The allowable thrust directions form a convex cone. On an affine
  // segment the maximum tilt is therefore attained at an endpoint.
  if (lift.y <= 0 || finalLift.y <= 0 || tilt > props.tilt)
    return refuseKernel(
      "tilt",
      "tilt",
      tilt,
      "Reduce acceleration or raise the tilt limit.",
      { maximum: props.tilt, unit: "degrees" },
    );

  const attitude: ReturnType<typeof prepareRotorcraftArcAttitude> =
    prepareRotorcraftArcAttitude(lift, jerk, heading);
  const collectiveScale: number = (mass / 4) / thrust;
  const fixedAxis: boolean = V.length(V.cross(lift, jerk)) === 0;
  const rows: readonly IRotorcraftAllocationRow[] = fixedAxis
    ? []
    : allocateRotorcraftMoments(rotors);
  const blades: readonly IRotorcraftBlade[] = rotors.map(
    ({ spin, speed }: Rotorcraft.IRotor): IRotorcraftBlade => ({
      sign: spin === "clockwise" ? -1 : 1,
      limit: speed,
      limitSquared: speed * speed,
    }),
  );
  const turnAt: (t: number) => number[] = fixedAxis ? fixedTurns : readTurns;
  const startSquared: number = fixedAxis ? collectiveScale * V.length(lift) : 0;
  const endSquared: number = fixedAxis
    ? collectiveScale * V.length(finalLift)
    : 0;
  const startSpeed: number = Math.sqrt(startSquared);
  const fixedAttitude: IAutoMovieQuaternion | undefined = fixedAxis
    ? attitude.at(0).rotation()
    : undefined;
  const inertiaCopy: IAutoMovieVector3 | undefined =
    fixedAxis ? undefined : V.copy(inertia);
  const maxInertia: number = fixedAxis
    ? 0
    : Math.max(inertia.x, inertia.y, inertia.z);
  const collectiveSlope: number = fixedAxis
    ? 0
    : collectiveScale * V.length(jerk);
  let phase: ((t: number) => number[]) | undefined;
  if (fixedAxis) {
    const peak: number = Math.sqrt(Math.max(startSquared, endSquared));
    for (const [i, { limit }] of blades.entries())
      if (!(peak <= limit)) return refuseRotorcraftSpeed(i, limit, peak);
  } else {
    const start: number[] = squaredAt(0);
    const finish: number[] = squaredAt(end);
    const startFailure: IKernelRefusal<"thrust"> | undefined =
      verifyPoint(start);
    if (startFailure !== undefined) return startFailure;
    const endFailure: IKernelRefusal<"thrust"> | undefined =
      verifyPoint(finish);
    if (endFailure !== undefined) return endFailure;
    const failure: IKernelRefusal<"thrust"> | undefined =
      certify(0, end, 0);
    if (failure !== undefined) return failure;
    phase = prepareRotorcraftArcPhase(
      end,
      start.map(Math.sqrt),
      finish.map(Math.sqrt),
      speedAt,
    );
    if (phase === undefined)
      return refuseKernel(
        "thrust",
        "waypoints",
        end,
        "Lengthen the arc until rotor travel can be resolved.",
      );
  }

  const firstFrame: IAutoMovieMotionFrameSample = frameAt(0);
  const lastFrame: IAutoMovieMotionFrameSample = frameAt(end);
  const finalTurns: number[] = turnAt(end);
  const stopped: number[] = blades.map((): number => 0);
  return {
    success: true,
    value: {
      start: 0,
      end,
      instants,
      tilt,
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < 0) return holdRotorcraftFrame(firstFrame);
        if (t > end) return holdRotorcraftFrame(lastFrame);
        return frameAt(t);
      },
      rotors: (t: number): number[] =>
        t < 0 || t > end ? stopped.slice() : speedAt(t),
      turns: (t: number): number[] => {
        if (t <= 0) return stopped.slice();
        if (t >= end) return finalTurns.slice();
        return turnAt(t);
      },
    },
  };

  function frameAt(t: number): IAutoMovieMotionFrameSample {
    const bank: ReturnType<typeof attitude.at> | undefined =
      fixedAttitude === undefined ? attitude.at(t) : undefined;
    const rotation: IAutoMovieQuaternion =
      bank === undefined
        ? AutoMovieEngineQuaternion.copy(fixedAttitude!)
        : bank.rotation();
    return {
      transform: { position: positionAt(t), rotation },
      velocity: velocityAt(t),
      angularVelocity: bank?.rate ?? V.create(),
      acceleration: V.addScaled(initialAcceleration, jerk, t),
    };
  }

  function squaredAt(t: number): number[] {
    const total: number = collectiveScale * V.length(V.addScaled(lift, jerk, t));
    const moment: IAutoMovieVector3 = attitude.at(t).moment(inertiaCopy!);
    return rows.map(({ row }): number => total + V.dot(row, moment));
  }

  function speedAt(t: number): number[] {
    if (!fixedAxis) return squaredAt(t).map(Math.sqrt);
    const speed: number = fixedSpeed(t);
    return blades.map((): number => speed);
  }

  function fixedSpeed(t: number): number {
    const u: number = t / end;
    return Math.sqrt((1 - u) * startSquared + u * endSquared);
  }

  function fixedTurns(t: number): number[] {
    const speed: number = fixedSpeed(t);
    // The divided difference of u^(3/2), factored to allow equal speeds.
    const sum: number = startSpeed + speed;
    const travel: number =
      (2 * t * (sum - (startSpeed / sum) * speed)) / 3;
    return blades.map(
      ({ sign }): number => sign * travel / AutoMovieEngineQuaternion.DEG2RAD,
    );
  }

  function readTurns(t: number): number[] {
    return phase!(t).map(
      (radians: number, i: number): number =>
        blades[i]!.sign * radians / AutoMovieEngineQuaternion.DEG2RAD,
    );
  }

  function verifyPoint(
    squared: readonly number[],
  ): IKernelRefusal<"thrust"> | undefined {
    for (const [i, value] of squared.entries()) {
      if (value < 0)
        return refuseKernel(
          "thrust",
          `rotors[${i}].thrust`,
          value * thrust,
          "Reduce angular acceleration so this rotor needs only upward thrust.",
          { minimum: 0, unit: "N" },
        );
      const { limit }: IRotorcraftBlade = blades[i]!;
      const speed: number = Math.sqrt(value);
      if (!(speed <= limit)) return refuseRotorcraftSpeed(i, limit, speed);
    }
    return undefined;
  }

  function certify(
    from: number,
    to: number,
    depth: number,
  ): IKernelRefusal<"thrust"> | undefined {
    const half: number = (to - from) / 2;
    const mid: number = from + half;
    const squared: number[] = squaredAt(mid);
    const failure: IKernelRefusal<"thrust"> | undefined =
      verifyPoint(squared);
    if (failure !== undefined) return failure;
    // Enclose every squared speed using the mean-value bound on its rate.
    const momentSlope: number = attitude.momentSlope(from, to, maxInertia);
    for (const [i, { limit, limitSquared }] of blades.entries()) {
      const centre: number = squared[i]!;
      const margin: number =
        half * (collectiveSlope + rows[i]!.scale * momentSlope);
      if (centre >= margin && centre + margin <= limitSquared) continue;
      if (depth >= ROTORCRAFT_ALLOCATION_MAX_DEPTH || mid <= from || mid >= to)
        return refuseKernel(
          "thrust",
          `rotors[${i}].speed`,
          limit,
          "Give the flight more rotor headroom or reduce its acceleration.",
        );
      return certify(from, mid, depth + 1) ?? certify(mid, to, depth + 1);
    }
    return undefined;
  }
}
