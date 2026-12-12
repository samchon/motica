import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieResult,
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMath,
  AutoMovieEngineVector3,
} from "../../math/index";
import { AutoMovieEngineMotionBallistic } from "../../motion/AutoMovieEngineMotionBallistic";
import type { AutoMovieEngineMotionJet } from "../../motion/AutoMovieEngineMotionJet";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import type { IAxialMotion } from "./IAxialMotion";
import type { IAxialState } from "./IAxialState";
import type { IReversePulse } from "./IReversePulse";

/**
 * Plans a run of pulses, each a contraction, a refill and a coast.
 */
export function jetPrepare(
  props: AutoMovieEngineMotionJet.IProps,
  reverseAt: (number) | undefined,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionJet.IPlan, never>
  | IKernelRefusal<AutoMovieEngineMotionJet.RefusalKind> {
  const { start, count, period, drag, closing, density = 1000 } = props;
  function refuse(type: AutoMovieEngineMotionJet.RefusalKind, axis: string, value: number, fix: string): IKernelRefusal<AutoMovieEngineMotionJet.RefusalKind> {
    return { success: false, type, axis, value, feasible: null, fix };
  }
  for (const axis of ["radius", "depth", "opening", "period", "mass"] as const)
    if (props[axis] <= 0)
      return refuse("size", axis, props[axis], "Supply a positive value.");
  if (drag <= 0) return refuse("drag", "drag", drag, "Supply positive drag per metre.");
  if (density <= 0) return refuse("size", "density", density, "Supply positive water density.");
  if (!Number.isSafeInteger(count) || count < 1)
    return refuse("size", "count", count, "Use a positive whole number of pulses.");
  if (
    reverseAt !== undefined &&
    (!Number.isSafeInteger(reverseAt) || reverseAt < 1 || reverseAt >= count)
  )
    return refuse("turn", "reverseAt", reverseAt, "Choose a pulse after the first and within the run.");
  if (closing < 0 || closing > 1)
    return refuse("shares", "closing", closing, "Use a radial closing share from zero to one.");
  if (props.contraction <= 0 || props.contraction >= 1)
    return refuse("shares", "contraction", props.contraction, "Leave time for contraction and refill.");
  if (props.refill <= 0 || props.refill + props.contraction > 1)
    return refuse("shares", "refill", props.refill, "Fit a positive refill into the remaining period.");
  if (AutoMovieEngineVector3.length(props.direction) === 0)
    return refuse("size", "direction", 0, "Give the swim a nonzero direction.");

  const origin: IAutoMovieVector3 = { ...props.origin };
  const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    props.direction,
  );
  const rotation: IAutoMovieQuaternion = AutoMovieEngineMath.rotationBetween(
    { x: 0, y: 0, z: 1 },
    direction,
  );
  const power: number = period * props.contraction;
  const refill: number = period * props.refill;
  const glide: number = period - power;
  const areaLoss: number = closing * (2 - closing);
  const flow: number = (2 * Math.PI / 3) * props.radius ** 2 * props.depth * areaLoss / power;
  const thrust: number = density * flow ** 2 / (Math.PI * props.opening ** 2 * props.mass);
  const terminal: number = Math.sqrt(thrust / drag);
  const rate: number = terminal * drag;
  const tangent: number = Math.tanh(rate * power);
  const resistance: number = rate * glide;
  // Fixed point of powered acceleration followed by the quadratic glide.
  const linear: number = resistance * tangent;
  const inlet: number = tangent === 0 ? 0 : 2 * tangent /
    (linear + Math.hypot(linear, 2 * Math.sqrt(tangent * (tangent + resistance))));
  function powerSpeed(entry: number, rise: number): number {
    return terminal * (entry + rise) / (1 + entry * rise);
  }
  function powerDistance(entry: number, seconds: number, rise: number): number {
    const x: number = rate * seconds;
    const logCosh: number = x < 20
      ? Math.log1p(Math.sinh(x) ** 2) / 2
      : x + Math.log1p(Math.exp(-2 * x)) - Math.LN2;
    return (logCosh + Math.log1p(entry * rise)) / drag;
  }
  const stroke: number = powerDistance(inlet, power, tangent);
  const coast = AutoMovieEngineMotionBallistic.prepareDragCoast(
    powerSpeed(inlet, tangent),
    drag,
  );
  const stride: number = stroke + coast(glide).distance;
  const end: number = start + count * period;
  const instants: IAutoMovieMotionTrajectory.IPlanInstant[] = [];
  for (let k = 0; k < count; ++k) {
    const begin: number = start + k * period;
    instants.push(
      { time: begin, label: "contract" + k },
      { time: begin + power, label: "refill" + k },
      { time: begin + power + refill, label: "coast" + k },
    );
  }
  let read: (t: number) => IAutoMovieMotionFrameSample = at;
  if (reverseAt !== undefined && thrust !== 0) {
    const reverseStart: number = instants[3 * reverseAt]!.time;
    const reverse: (t: number) => IAxialMotion = prepareReverse(reverseAt);
    read = (t: number): IAutoMovieMotionFrameSample => {
      if (t < reverseStart) return at(t);
      const motion: IAxialMotion = reverse(t);
      return frame(motion.distance, motion.speed, motion.acceleration);
    };
  }

  function prepareReverse(first: number): (t: number) => IAxialMotion {
    // Retain each pulse's initial state in the reversed thrust frame.
    const pulses: IReversePulse[] = [];
    let position: number = 0;
    let entry: number = -terminal * inlet;
    for (let k: number = first; k < count; ++k) {
      const powered: (seconds: number) => IAxialState = preparePower(entry);
      const strokeEnd: IAxialState = powered(power);
      const sign: number = Math.sign(strokeEnd.speed);
      const glideAt: (seconds: number) => AutoMovieEngineMotionBallistic.ICoast =
        AutoMovieEngineMotionBallistic.prepareDragCoast(
          Math.abs(strokeEnd.speed),
          drag,
        );
      const begin: number = instants[3 * k]!.time;
      const cutoff: number = instants[3 * k + 1]!.time;
      pulses.push({
        begin,
        cutoff,
        position,
        powered,
        stroke: strokeEnd.distance,
        sign,
        glideAt,
      });
      const last: AutoMovieEngineMotionBallistic.ICoast = glideAt(glide);
      position += strokeEnd.distance + sign * last.distance;
      entry = sign * last.speed;
    }
    const prefix: number = first * stride;
    const finish: number = prefix - position;
    const segment: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
      pulses.length + 1,
      (index: number): number =>
        index < pulses.length ? pulses[index]!.begin : end,
      "next",
    );
    return (t: number): IAxialMotion => {
      if (t >= end) return { distance: finish, speed: 0, acceleration: 0 };
      const pulse: IReversePulse = pulses[segment(t)]!;
      const contracting: boolean = t < pulse.cutoff;
      const draw: IAxialState = contracting
        ? pulse.powered(t - pulse.begin)
        : pulse.glideAt(t - pulse.cutoff);
      const advance: number = contracting
        ? draw.distance
        : pulse.stroke + pulse.sign * draw.distance;
      const velocity: number = contracting
        ? draw.speed
        : pulse.sign * draw.speed;
      return {
        distance: prefix - (pulse.position + advance),
        speed: -velocity,
        acceleration: drag * Math.abs(velocity) * velocity - (contracting ? thrust : 0),
      };
    };
  }

  function preparePower(incoming: number): (seconds: number) => IAxialState {
    const signed: number = incoming / terminal;
    const entry: number = Math.max(0, signed);
    // Integrate dv/dt = thrust + drag * v² while velocity is negative.
    // After the zero crossing the ordinary hyperbolic power stroke resumes.
    const stop: number = signed < 0 ? Math.atan(-signed) / rate : 0;
    const brake: number = signed < 0
      ? -Math.log1p(signed ** 2) / (2 * drag)
      : 0;
    return (seconds: number): IAxialState => {
      if (seconds === 0) return { distance: 0, speed: incoming };
      if (seconds < stop) {
        const q: number = rate * seconds;
        const rise: number = Math.tan(q);
        return {
          distance: -Math.log1p(-2 * Math.sin(q / 2) ** 2 - signed * Math.sin(q)) / drag,
          speed: terminal * (signed + rise) / (1 - signed * rise),
        };
      }
      const forward: number = seconds - stop;
      const rise: number = Math.tanh(rate * forward);
      return {
        distance: brake + powerDistance(entry, forward, rise),
        speed: powerSpeed(entry, rise),
      };
    };
  }

  function turns(t: number): number {
    return t >= end ? count : Math.max(0, (t - start) / period);
  }
  function excursion(t: number): number {
    if (closing === 0) return 0;
    const cycles: number = turns(t);
    const phase: number = (cycles - Math.floor(cycles)) * period;
    const fraction: number = phase < power
      ? phase / power
      : Math.max(0, 1 - (phase - power) / refill);
    return fraction * (2 - closing) / (1 + Math.sqrt(Math.max(0, 1 - areaLoss * fraction)));
  }
  function at(t: number): IAutoMovieMotionFrameSample {
    const cycles: number = turns(t);
    const whole: number = Math.floor(cycles);
    let distance: number = whole * stride;
    let speed: number = 0;
    let acceleration: number = 0;
    if (t >= start && t < end) {
      const phase: number = (cycles - whole) * period;
      if (phase < power) {
        const rise: number = Math.tanh(rate * phase);
        speed = powerSpeed(inlet, rise);
        distance += powerDistance(inlet, phase, rise);
        acceleration = thrust - drag * speed ** 2;
      } else {
        const sample: AutoMovieEngineMotionBallistic.ICoast = coast(
          phase - power,
        );
        speed = sample.speed;
        distance += stroke + sample.distance;
        acceleration = -drag * speed ** 2;
      }
    }
    return frame(distance, speed, acceleration);
  }
  function frame(distance: number, speed: number, acceleration: number): IAutoMovieMotionFrameSample {
    return {
      transform: {
        position: AutoMovieEngineVector3.addScaled(origin, direction, distance),
        rotation: { ...rotation },
      },
      velocity: AutoMovieEngineVector3.scale(direction, speed),
      acceleration: AutoMovieEngineVector3.scale(direction, acceleration),
      angularVelocity: { x: 0, y: 0, z: 0 },
    };
  }
  return {
    success: true,
    value: {
      start,
      end,
      stride,
      instants,
      turns,
      closing: excursion,
      at: read,
    },
  };
}
