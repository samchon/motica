import type {
  IAutoMovieMotionTrajectory,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineQuaternion as Q } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 as V } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionFlight as Flight } from "../../motion/AutoMovieEngineMotionFlight";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import { describeKernelRefusal } from "../validation-shared/describeKernelRefusal";
import { meanFlightTurnComponent } from "./meanFlightTurnComponent";

export function prepareFlight(
  props: Flight.IProps,
): Flight.IResult {
  const orient = Q.prepareFromEuler();
  const phases: { end: number; read: (time: number) => Flight.IState }[] = [];
  const legs: Flight.ILegSpan[] = [];
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  let position = { ...props.start.position };
  let heading = props.start.heading * DEG2RAD;
  let climb = props.start.climb * DEG2RAD;
  let speed = props.start.speed;
  const startTime: number = props.start.time;
  const startClimb: number = props.start.climb;
  const startHeading: number = props.start.heading;
  let time: number = startTime;
  let distance = 0;
  let failure: IKernelRefusal<Flight.RefusalKind> | undefined;
  let axis = "";
  let trim = props.incidence ?? 0;
  function phase(
    length: number,
    target: number,
    pitch: number,
    yaw = 0,
    roll = 0,
    endTrim = props.incidence ?? 0,
    barrel = 0,
  ): void {
    if (failure || (length === 0 && target === speed)) return;
    const duration = (2 * length) / (speed + target);
    const accel = (target - speed) / duration;
    if (
      // The leg duration can overflow or vanish.
      duration <= 0 ||
      duration === Infinity ||
      accel > props.acceleration * (1 + 1e-12) ||
      -accel > props.deceleration * (1 + 1e-12)
    ) {
      failure = refuseKernel(
        "speed",
        axis + ".speed",
        target,
        "Lengthen the leg or change its end speed.",
        {
          minimum: Math.sqrt(
            Math.max(0, speed ** 2 - 2 * props.deceleration * length),
          ),
          maximum: Math.sqrt(speed ** 2 + 2 * props.acceleration * length),
          unit: "m/s",
        },
      );
      return;
    }
    const p = position,
      h = heading,
      c = climb,
      v = speed,
      s = distance,
      t = time,
      initialTrim = trim;
    const dh = yaw / length,
      dc = (pitch - c) / length;
    const twist = (roll * DEG2RAD) / length;
    const circular = barrel * twist;
    if (Math.abs(circular) > 1) {
      failure = refuseKernel(
        "roll",
        axis,
        Math.abs(roll),
        "Lengthen the barrel roll to contain its circumference.",
      );
      return;
    }
    const axial = Math.sqrt(1 - circular ** 2);
    function read(second: number): Flight.IState {
      const dt = Math.max(0, Math.min(duration, second - t));
      const velocity = v + accel * dt;
      const travel = (dt * (v + velocity)) / 2;
      const share = travel / length;
      const a = h + dh * travel,
        b = c + dc * travel;
      const forward = {
        x: Math.sin(a) * Math.cos(b),
        y: Math.sin(b),
        z: Math.cos(a) * Math.cos(b),
      };
      const side = { x: Math.cos(a), y: 0, z: -Math.sin(a) };
      const up = V.cross(forward, side);
      const lateral = velocity ** 2 * dh * Math.cos(b);
      const lift = STANDARD_GRAVITY * Math.cos(b) + velocity ** 2 * dc;
      const bank =
        (dh === 0 ? 0 : Math.atan2(lateral, lift) / DEG2RAD) + roll * share;
      const nose = b + (initialTrim + (endTrim - initialTrim) * share) * DEG2RAD;
      const rotation = orient({
        order: "YXZ",
        x: -nose / DEG2RAD,
        y: a / DEG2RAD,
        z: -bank,
      });
      const rollAxis = Q.rotateVector(rotation, { x: 0, y: 0, z: 1 });
      const lateralRate =
        2 * velocity * accel * dh * Math.cos(b) -
        velocity ** 3 * dh * dc * Math.sin(b);
      const liftRate =
        -STANDARD_GRAVITY * Math.sin(b) * dc * velocity + 2 * velocity * accel * dc;
      const bankRate =
        (roll * DEG2RAD * velocity) / length +
        (dh === 0
          ? 0
          : (lift * lateralRate - lateral * liftRate) /
            (lift ** 2 + lateral ** 2));
      const result: Flight.IState = {
        distance: s + travel,
        speed: velocity,
        climb: b / DEG2RAD,
        bank,
        load: Math.hypot(lift, lateral) / STANDARD_GRAVITY,
        frame: {
          transform: {
            position: {
              x:
                p.x +
                (travel / 2) *
                  (meanFlightTurnComponent(h + c, (dh + dc) * travel, false) +
                    meanFlightTurnComponent(h - c, (dh - dc) * travel, false)),
              y: p.y + travel * meanFlightTurnComponent(c, dc * travel, false),
              z:
                p.z +
                (travel / 2) *
                  (meanFlightTurnComponent(h + c, (dh + dc) * travel, true) +
                    meanFlightTurnComponent(h - c, (dh - dc) * travel, true)),
            },
            rotation,
          },
          velocity: V.scale(forward, velocity),
          acceleration: V.add(
            V.scale(forward, accel),
            V.add(V.scale(side, lateral), V.scale(up, velocity ** 2 * dc)),
          ),
          angularVelocity: V.add(
            { x: 0, y: dh * velocity, z: 0 },
            V.add(
              V.scale(
                side,
                -velocity * (dc + ((endTrim - initialTrim) * DEG2RAD) / length),
              ),
              V.scale(rollAxis, -bankRate),
            ),
          ),
        },
      };
      if (barrel > 0) {
        const sweep = twist * travel;
        const radial = V.add(
          V.scale(side, Math.sin(sweep)),
          V.scale(up, Math.cos(sweep)),
        );
        const tangent = V.add(
          V.scale(side, Math.cos(sweep)),
          V.scale(up, -Math.sin(sweep)),
        );
        const direction = V.add(
          V.scale(forward, axial),
          V.scale(tangent, circular),
        );
        result.frame.transform.position = V.add(
          p,
          V.add(
            V.scale(forward, axial * travel),
            V.scale(V.subtract(radial, up), barrel),
          ),
        );
        result.frame.velocity = V.scale(direction, velocity);
        result.frame.acceleration = V.scale(
          radial,
          -barrel * (twist * velocity) ** 2,
        );
        result.climb = Math.asin(direction.y) / DEG2RAD;
        result.load =
          V.length(
            V.add(result.frame.acceleration, { x: 0, y: STANDARD_GRAVITY, z: 0 }),
          ) / STANDARD_GRAVITY;
      }
      return result;
    }
    const end = time + duration;
    const firstState = read(t);
    const last = read(end);
    if (props.load !== undefined) {
      let peak = Math.max(firstState.load, last.load);
      if (barrel > 0 && Math.abs(roll) >= 180) {
        // Radial acceleration reverses its vertical component at half a turn.
        const radial = barrel * (twist * v) ** 2 / STANDARD_GRAVITY;
        peak = Math.max(peak, Math.sqrt(1 + radial ** 2 + 2 * radial * Math.cos(c)));
      } else if (dh === 0 && dc !== 0 && Math.abs(2 * accel) <= STANDARD_GRAVITY) {
        // Signed normal load is cos(b) + dc * (v² + 2 a s) / g.
        // At each repeated stationary angle its values form an arithmetic
        // progression, so only its first and last occurrences can dominate.
        const root = Math.asin(2 * accel / STANDARD_GRAVITY);
        const period = 2 * Math.PI;
        for (const base of [root, Math.PI - root]) {
          const first = Math.ceil((Math.min(c, pitch) - base) / period);
          const final = Math.floor((Math.max(c, pitch) - base) / period);
          if (first > final) continue;
          for (const cycle of [first, final]) {
            const travel = (base + period * cycle - c) / dc;
            const normal = Math.cos(base) + dc * (v ** 2 + 2 * accel * travel) / STANDARD_GRAVITY;
            peak = Math.max(peak, Math.abs(normal));
          }
        }
      }
      if (peak > props.load) {
        failure = refuseKernel("load", axis, peak, "Slow down or widen the manoeuvre.");
        return;
      }
    }
    for (const point of [firstState, last]) {
      if (props.bank !== undefined && Math.abs(point.bank) > props.bank)
        failure = refuseKernel(
          "bank",
          axis,
          Math.abs(point.bank),
          "Widen the turn.",
        );
    }
    const rollRate = (Math.abs(roll) * Math.max(speed, target)) / length;
    if (props.roll !== undefined && rollRate > props.roll)
      failure = refuseKernel("roll", axis, rollRate, "Lengthen the roll.");
    if (failure !== undefined) return;
    phases.push({ end, read });
    position = last.frame.transform.position;
    time = end;
    heading += yaw;
    climb = pitch;
    distance += length;
    speed = target;
    trim = endTrim;
  }
  const mark = (label: string): void => {
    if (failure === undefined) instants.push({ label, time });
  };
  for (const [i, leg] of props.legs.entries()) {
    axis = `legs[${i}]`;
    const start = time;
    const firstInstant: number = instants.length;
    mark(`leg${i + 1}Start`);
    switch (leg.type) {
      case "climb":
        phase(leg.length, leg.speed, leg.angle * DEG2RAD);
        break;
      case "turn": {
        const pitch = (leg.climb ?? 0) * DEG2RAD;
        phase(
          (Math.abs(leg.angle) * DEG2RAD * leg.radius) /
            meanFlightTurnComponent(climb, pitch - climb, true),
          leg.speed,
          pitch,
          leg.angle * DEG2RAD,
        );
        break;
      }
      case "loop":
        phase(
          Math.abs(leg.angle) * DEG2RAD * leg.radius,
          leg.speed,
          climb + leg.angle * DEG2RAD,
        );
        break;
      case "roll":
        phase(leg.length, speed, climb, 0, leg.angle, trim, leg.barrel);
        break;
      case "takeoff": {
        phase(
          (leg.rotate ** 2 - speed ** 2) / (2 * props.acceleration),
          leg.rotate,
          0,
        );
        mark("rotate");
        phase(leg.rotate * leg.duration, leg.rotate, 0, 0, 0, leg.pitch);
        mark("liftoff");
        phase(
          leg.height / meanFlightTurnComponent(0, leg.climb * DEG2RAD, false),
          leg.speed,
          leg.climb * DEG2RAD,
        );
        break;
      }
      case "flare": {
        const approach = -leg.descent * DEG2RAD;
        const height = position.y - leg.ground;
        const radius = leg.height / (2 * Math.sin(approach / 2) ** 2);
        const touchAngle =
          height >= leg.height
            ? 0
            : -Math.acos(
                Math.min(1, Math.cos(approach) + Math.max(0, height) / radius),
              );
        const sink = -leg.touchdown * Math.sin(touchAngle);
        if (height < 0 || sink > leg.sink) {
          failure = refuseKernel(
            "sink",
            axis + ".sink",
            sink,
            "Begin the flare higher.",
            { maximum: leg.sink, unit: "m/s" },
          );
          break;
        }
        if (height > leg.height)
          phase(
            (height - leg.height) / -meanFlightTurnComponent(climb, approach - climb, false),
            speed,
            approach,
          );
        mark("flare");
        phase(
          height === 0
            ? 0
            : Math.min(height, leg.height) /
              -meanFlightTurnComponent(climb, touchAngle - climb, false),
          leg.touchdown,
          touchAngle,
          0,
          0,
          leg.pitch - touchAngle / DEG2RAD,
        );
        mark("touchdown");
        climb = 0;
        trim = leg.pitch;
        phase(
          (leg.touchdown ** 2 - leg.speed ** 2) / (2 * props.deceleration),
          leg.speed,
          0,
        );
        break;
      }
    }
    if (failure !== undefined) {
      if (time > start) legs.push({ start, end: time });
      else instants.length = firstInstant;
      break;
    }
    legs.push({ start, end: time });
  }
  if (phases.length === 0 && failure === undefined)
    failure = props.legs.length === 0
      ? refuseKernel("legs", "legs", 0, "Give at least one leg.")
      : refuseKernel("legs", "legs", 0, "Give a manoeuvre with positive duration.");
  const endTime: number = time;
  const lastPhase: number = phases.length - 1;
  const heldRotation = lastPhase >= 0 ? undefined : orient({
    order: "YXZ", x: -startClimb - (props.incidence ?? 0), y: startHeading, z: 0,
  });
  const phaseAt: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      phases.length,
      (index: number): number => phases[index]!.end,
    );
  const state = (t: number): Flight.IState => {
    if (heldRotation !== undefined)
      return {
        distance: 0,
        speed: 0,
        climb: startClimb,
        bank: 0,
        load: 0,
        frame: {
          transform: {
            position: { ...position },
            rotation: { ...heldRotation },
          },
          velocity: { x: 0, y: 0, z: 0 },
          acceleration: { x: 0, y: 0, z: 0 },
          angularVelocity: { x: 0, y: 0, z: 0 },
        },
      };
    const phase = phases[Math.min(lastPhase, phaseAt(t))]!;
    const sample = phase.read(t);
    if (t < startTime || t > endTime) {
      sample.speed = 0;
      sample.frame.velocity = { x: 0, y: 0, z: 0 };
      sample.frame.acceleration = { x: 0, y: 0, z: 0 };
      sample.frame.angularVelocity = { x: 0, y: 0, z: 0 };
    }
    return sample;
  };
  const value: Flight.IPlan = {
    start: startTime,
    end: endTime,
    length: distance,
    legs,
    instants: phases.length === 0 ? [] : instants,
    state,
    at: (t: number) => state(t).frame,
  };
  if (failure === undefined) return { success: true, value };
  return {
    success: false,
    value,
    errors: [{
      ...describeKernelRefusal(failure),
      location: { filmTime: endTime, point: { ...position } },
    }],
  };
}
