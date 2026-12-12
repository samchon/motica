import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import type { AutoMovieEngineMotionOrbit } from "../../motion/AutoMovieEngineMotionOrbit";
import { AutoMovieEngineMotionTrajectory } from "../../motion/AutoMovieEngineMotionTrajectory";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { STANDARD_GRAVITY } from "../physical-gravity/STANDARD_GRAVITY";
import { DEG2RAD } from "../rotation/quaternion/DEG2RAD";
import type { IOrbitAscentBurn } from "./IOrbitAscentBurn";
import type { IOrbitAscentFlight } from "./IOrbitAscentFlight";
import type { IOrbitAscentPhase } from "./IOrbitAscentPhase";
import type { IOrbitAscentRefusal } from "./IOrbitAscentRefusal";
import type { IOrbitAscentResult } from "./IOrbitAscentResult";
import { admitOrbitAscentHeight } from "./admitOrbitAscentHeight";
import { copyOrbitAscentTransform } from "./copyOrbitAscentTransform";
import { holdOrbitAscentFrame } from "./holdOrbitAscentFrame";
import { orbitAscentBurnMass } from "./orbitAscentBurnMass";
import { orbitAscentIntegratedMinimum } from "./orbitAscentIntegratedMinimum";
import { orbitAscentVerticalMinimum } from "./orbitAscentVerticalMinimum";
import { prepareOrbitAscentVerticalBurn } from "./prepareOrbitAscentVerticalBurn";
import { refuseOrbitAscentPrecision } from "./refuseOrbitAscentPrecision";

/** Prepare the staged clock, initial vertical burns, coasts and steered burns. */
export function prepareOrbitAscent(
  props: AutoMovieEngineMotionOrbit.IAscent,
): IOrbitAscentResult {
  const { start, payload, stages, pitch, pitchTime }: AutoMovieEngineMotionOrbit.IAscent =
    props;
  const coast: number = props.coast ?? 0;
  if (stages.length === 0)
    return refuseKernel("time", "stages", 0, "give one or more powered stages", {
      minimum: 1,
      unit: "stages",
    });
  if (payload < 0)
    return refuseKernel("mass", "payload", payload, "give a nonnegative payload", {
      minimum: 0,
      unit: "kg",
    });
  if (coast < 0)
    return refuseKernel("time", "coast", coast, "give a nonnegative coast", {
      minimum: 0,
      unit: "s",
    });
  if (pitch <= 0 || pitch >= 90)
    return refuseKernel("tilt", "pitch", pitch, "give a pitch strictly between 0 and 90 degrees", {
      minimum: 0,
      maximum: 90,
      unit: "°",
    });
  const pitchStart: number = start + pitchTime;
  const pitchEnd: number = pitchStart + pitch;
  if (pitchTime < 0)
    return refuseKernel("time", "pitchTime", pitchTime, "pitch at or after ignition", {
      minimum: 0,
      unit: "s",
    });
  if ((pitchTime > 0 && pitchStart <= start) || pitchEnd <= pitchStart)
    return refuseOrbitAscentPrecision("pitchTime", pitchTime);

  const gravity: number = STANDARD_GRAVITY;
  const spent: number[] = [];
  let stack: number = payload;
  for (let index: number = stages.length - 1; index >= 0; --index) {
    const { dry, propellant, impulse, thrust }: AutoMovieEngineMotionOrbit.IStage = stages[index]!;
    if (dry <= 0 || propellant <= 0) {
      const field: "dry" | "propellant" = dry <= 0 ? "dry" : "propellant";
      return refuseKernel(
        "mass",
        `stages[${index}].${field}`,
        stages[index]![field],
        "give a strictly positive stage mass",
        { minimum: 0, unit: "kg" },
      );
    }
    if (impulse <= 0)
      return refuseKernel("thrust", `stages[${index}].impulse`, impulse,
        "give a strictly positive specific impulse", { minimum: 0, unit: "s" });
    spent[index] = stack + dry;
    stack = spent[index]! + propellant;
    const weight: number = stack * gravity;
    // The stack weight and the thrust per mass can overflow.
    if (weight === Infinity || thrust / spent[index]! === Infinity)
      return refuseOrbitAscentPrecision(`stages[${index}].thrust`, thrust);
    if (thrust < weight)
      return refuseKernel("thrust", `stages[${index}].thrust`, thrust,
        "supply at least the weight of the attached stack", {
          minimum: weight,
          unit: "N",
        });
  }
  const wetMass: number = stack;
  const burns: IOrbitAscentBurn[] = [];
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [
    { label: "ignition", time: start },
    { label: "pitch", time: pitchStart },
  ];
  let next: number = start;
  for (let index: number = 0; index < stages.length; ++index) {
    const { impulse, propellant, thrust }: AutoMovieEngineMotionOrbit.IStage = stages[index]!;
    // RocketPy d7039051 (MIT), rocketpy/motors/motor.py: constant exhaust
    // speed makes propellant flow equal to thrust divided by exhaust speed.
    const exhaust: number = impulse * gravity;
    const end: number = next + propellant / (thrust / exhaust);
    const wait: number = index < stages.length - 1 ? coast : 0;
    const separation: number = end + wait;
    // The burnout and separation can overflow or round onto their start.
    if (end <= next || separation === Infinity || (wait > 0 && separation <= end))
      return refuseOrbitAscentPrecision(`stages[${index}].impulse`, impulse);
    burns.push({
      start: next,
      end,
      separation,
      propellant,
      spent: spent[index]!,
      exhaust,
      thrust,
    });
    instants.push(
      { label: `burnout${index + 1}`, time: end },
      { label: `separation${index + 1}`, time: separation },
    );
    next = separation;
  }
  const end: number = next;
  if (pitchStart >= end)
    return refuseKernel("time", "pitchTime", pitchTime, "pitch before the final cutoff", {
      maximum: end - start,
      unit: "s",
    });
  instants.sort(
    (a: IAutoMovieMotionTrajectory.IPlanInstant, b: IAutoMovieMotionTrajectory.IPlanInstant): number =>
      a.time - b.time,
  );

  const heading: number = (props.heading % 360) * DEG2RAD;
  const x: number = Math.sin(heading);
  const z: number = Math.cos(heading);
  const axis: IAutoMovieVector3 = { x: z, y: 0, z: -x };
  const pad: IAutoMovieVector3 = { ...props.pad };
  const turn: (deg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(axis);
  const yaw: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
    x: 0, y: 1, z: 0,
  })(props.heading % 360);

  // PEGAS-MATLAB 26dba6a1 (MIT), MATLAB/flightSim3D.m, natural gravity turn:
  // command a one-degree-per-second pitch ramp and hold until prograde.
  function guide(t: number, ahead: number, up: number): number {
    if (t < pitchStart) return 0;
    const command: number = Math.min(pitch, t - pitchStart) * DEG2RAD;
    return ahead > 0 ? Math.max(command, Math.atan2(ahead, up)) : command;
  }

  const step: number = AutoMovieEngineMotionTrajectory.integrateMotionTrajectoryStep();
  // Keep the same maximum retained-step budget as the adaptive integrator.
  const limit: number = 100000;
  let steps: number = 0;
  let state: IOrbitAscentFlight = { distance: 0, height: 0, ahead: 0, up: 0 };
  const phases: IOrbitAscentPhase[] = [];
  for (const burn of burns) {
    const edges: number[] = [burn.start];
    if (burn.start < pitchStart && pitchStart < burn.end) edges.push(pitchStart);
    if (burn.start < pitchEnd && pitchEnd < burn.end) edges.push(pitchEnd);
    edges.push(burn.end);
    for (let index: number = 1; index < edges.length; ++index) {
      const from: number = edges[index - 1]!;
      const to: number = edges[index]!;
      const duration: number = to - from;
      const initial: IOrbitAscentFlight = state;
      if (from === pitchStart && from > start && initial.ahead === 0 && initial.up <= 0)
        return refuseKernel("tilt", "pitchTime", pitchTime, "begin the turn while the craft is climbing");
      let read: (t: number) => IOrbitAscentFlight;
      let lowest: number;
      if (to <= pitchStart) {
        read = prepareOrbitAscentVerticalBurn(burn, initial);
        const terminal: IOrbitAscentFlight = read(duration);
        lowest =
          from === start
            ? terminal.height
            : orbitAscentVerticalMinimum(read, initial, terminal, duration);
      } else {
        steps += Math.ceil(duration / step);
        if (steps > limit)
          return refuseKernel("precision", "pitchTime", pitchTime,
            "shorten the steered burn or pitch later");
        const trajectory: IAutoMovieIntegrateMotionTrajectory.ITrajectory =
          AutoMovieEngineMotionTrajectory.integrateMotionTrajectory({
            start: 0,
            end: duration,
            h: step,
            x0: [initial.distance, initial.height, initial.ahead, initial.up],
            f: (t: number, values: readonly number[]): IAutoMovieIntegrateMotionTrajectory.IRate => {
              const ahead: number = values[2]!;
              const up: number = values[3]!;
              const angle: number = guide(from + t, ahead, up);
              const acceleration: number = burn.thrust / orbitAscentBurnMass(burn, from + t);
              return {
                dx: [
                  ahead,
                  up,
                  acceleration * Math.sin(angle),
                  acceleration * Math.cos(angle) - gravity,
                ],
              };
            },
          }).value;
        lowest = orbitAscentIntegratedMinimum(trajectory, from === start);
        read = (t: number): IOrbitAscentFlight => {
          const values: readonly number[] = trajectory.at(t).x;
          return { distance: values[0]!, height: values[1]!, ahead: values[2]!, up: values[3]! };
        };
      }
      state = read(duration);
      const failure: IOrbitAscentRefusal | null =
        admitOrbitAscentHeight(state, lowest, to, pitch, pad);
      if (failure !== null) return failure;
      phases.push({ start: from, end: to, burn, read });
    }
    if (burn.separation > burn.end) {
      const initial: IOrbitAscentFlight = state;
      const duration: number = burn.separation - burn.end;
      const read: (t: number) => IOrbitAscentFlight = (t: number): IOrbitAscentFlight => ({
        distance: initial.distance + initial.ahead * t,
        height: initial.height + (initial.up - (gravity * t) / 2) * t,
        ahead: initial.ahead,
        up: initial.up - gravity * t,
      });
      if (burn.end <= pitchStart && pitchStart < burn.separation && read(pitchStart - burn.end).up <= 0)
        return refuseKernel("tilt", "pitchTime", pitchTime, "begin the turn while the craft is climbing");
      state = read(duration);
      const failure: IOrbitAscentRefusal | null =
        admitOrbitAscentHeight(
          state,
          Math.min(initial.height, state.height),
          burn.separation,
          pitch,
          pad,
        );
      if (failure !== null) return failure;
      phases.push({
        start: burn.end,
        end: burn.separation,
        burn: null,
        mass: burn.spent,
        read,
      });
    }
  }

  const find: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
    phases.length,
    (index: number): number => phases[index]!.end,
  );
  const entry: IAutoMovieMotionFrameSample["transform"] = {
    position: pad,
    rotation: yaw,
  };
  const cutoff: IAutoMovieMotionFrameSample = frame(end, state, 0);
  function frame(
    t: number,
    sample: IOrbitAscentFlight,
    thrust: number,
  ): IAutoMovieMotionFrameSample {
    const angle: number = guide(t, sample.ahead, sample.up);
    const aligned: boolean = sample.ahead > 0 && angle > Math.min(pitch, t - pitchStart) * DEG2RAD;
    const rate: number = t < pitchStart
      ? 0
      : aligned
        ? ((gravity / Math.hypot(sample.ahead, sample.up)) * Math.sin(angle))
        : t < pitchEnd
          ? DEG2RAD
          : 0;
    const horizontal: number = thrust * Math.sin(angle);
    return {
      transform: {
        position: {
          x: pad.x + x * sample.distance,
          y: pad.y + sample.height,
          z: pad.z + z * sample.distance,
        },
        rotation: AutoMovieEngineQuaternion.multiply(turn(angle / DEG2RAD), yaw),
      },
      velocity: { x: x * sample.ahead, y: sample.up, z: z * sample.ahead },
      angularVelocity: { x: axis.x * rate, y: 0, z: axis.z * rate },
      acceleration: {
        x: x * horizontal,
        y: thrust * Math.cos(angle) - gravity,
        z: z * horizontal,
      },
    };
  }
  return {
    success: true,
    value: {
      start,
      end,
      instants,
      burnouts: burns.map((burn: IOrbitAscentBurn): number => burn.end),
      separations: burns.map((burn: IOrbitAscentBurn): number => burn.separation),
      at: (t: number): IAutoMovieMotionFrameSample => {
        if (t < start) return holdOrbitAscentFrame(entry);
        if (t > end) return holdOrbitAscentFrame(cutoff.transform);
        if (t === end)
          return {
            transform: copyOrbitAscentTransform(cutoff.transform),
            velocity: { ...cutoff.velocity },
            acceleration: { ...cutoff.acceleration },
            angularVelocity: { ...cutoff.angularVelocity },
          };
        const phase: IOrbitAscentPhase = phases[find(t)]!;
        const drive: number =
          phase.burn === null ? 0 : phase.burn.thrust / orbitAscentBurnMass(phase.burn, t);
        return frame(t, phase.read(t - phase.start), drive);
      },
      mass: (t: number): number => {
        if (t < start) return wetMass;
        if (t >= end) return payload;
        const phase: IOrbitAscentPhase = phases[find(t)]!;
        return phase.burn === null ? phase.mass : orbitAscentBurnMass(phase.burn, t);
      },
      thrust: (t: number): number =>
        t < start || t >= end ? 0 : (phases[find(t)]!.burn?.thrust ?? 0),
    },
  };
}
