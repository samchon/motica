import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../../math/AutoMovieEngineKeyframeSearch";
import { refuseTrajectory } from "../../motion-path/timing/refuseTrajectory";
import type { IMotionSpeedMoving } from "./IMotionSpeedMoving";
import type { IMotionSpeedReaching } from "./IMotionSpeedReaching";
import { prepareMotionSpeedArrival } from "./prepareMotionSpeedArrival";
import { prepareMotionSpeedMoving } from "./prepareMotionSpeedMoving";
import { prepareMotionSpeedReachingPhases } from "./prepareMotionSpeedReachingPhases";

/** Solve the phase layout before exposing the speed profile and its inverse. */
export function prepareMotionSpeedProfile(
  props: IAutoMovieSpeedProfile.IProps,
): IAutoMovieResult<
  IAutoMovieSpeedProfile.IProfile,
  IAutoMovieMotionTrajectory.IError,
  IAutoMovieSpeedProfile.IProfile | null
> {
  if (props.acceleration !== undefined && props.acceleration <= 0)
    return refuseTrajectory("acceleration", props.acceleration, `speedProfile: acceleration ${props.acceleration} is not positive`, "Use a positive acceleration.");
  if (props.deceleration !== undefined && props.deceleration <= 0)
    return refuseTrajectory("deceleration", props.deceleration, `speedProfile: deceleration ${props.deceleration} is not positive`, "Use a positive deceleration.");
  if (props.speed < 0)
    return refuseTrajectory("speed", props.speed, `speedProfile: the start speed ${props.speed} is negative`, "Use a nonnegative start speed.");
  function fail(
    axis: string,
    value: unknown,
    reason: string,
    fix: string,
  ): IAutoMovieResult.IFailure<IAutoMovieSpeedProfile.IProfile, IAutoMovieMotionTrajectory.IError> {
    return {
      ...refuseTrajectory(axis, value, `speedProfile: ${reason}`, fix),
      value: profile(),
    };
  }
  function missingRate(name: "acceleration" | "deceleration", index: number) {
    return fail(name, undefined, `stretch ${index} changes speed, which needs the profile's ${name}`, `Supply the profile's ${name} in metres per second squared.`);
  }

  const phases: IAutoMovieSpeedProfile.IPhase[] = [];
  const stretches: IAutoMovieSpeedProfile.IStretch[] = [];
  let t: number = props.start;
  let s: number = 0;
  let v: number = props.speed;
  for (const [k, stretch] of props.stretches.entries()) {
    const end: number = stretch.speed;
    const axis: string = `stretches[${k}]`;
    if (end < 0)
      return fail(`${axis}.speed`, end, `stretch ${k}'s speed ${end} is negative`, "Use a nonnegative speed mark.");
    if (stretch.kind === "seconds") {
      // One constant rate from the entry speed to the mark over the stated time.
      const duration: number = stretch.duration;
      if (duration <= 0)
        return fail(`${axis}.duration`, duration, `stretch ${k}'s duration ${duration} is not positive`, "Use a positive stretch duration.");
      const change: number = (end - v) / duration;
      if (change > 0 && props.acceleration === undefined)
        return missingRate("acceleration", k);
      if (change < 0 && props.deceleration === undefined)
        return missingRate("deceleration", k);
      if (change > 0 && change > props.acceleration!)
        return fail(`${axis}.speed`, end,
          `stretch ${k} speeds up at ${change} m/s squared, past the acceleration ${props.acceleration}`,
          "Lengthen the stretch or place a reachable speed mark.",
        );
      if (change < 0 && -change > props.deceleration!)
        return fail(`${axis}.speed`, end,
          `stretch ${k} slows at ${-change} m/s squared, past the deceleration ${props.deceleration}`,
          "Lengthen the stretch or place a reachable speed mark.",
        );
      const to: number = s + ((v + end) * duration) / 2;
      phases.push({
        start: t,
        end: t + duration,
        from: s,
        to,
        speed: v,
        acceleration: change,
        anchor: "start",
        stretch: k,
      });
      stretches.push({
        start: t,
        end: t + duration,
        from: s,
        to,
        peak: Math.max(v, end),
        up: change > 0 ? duration : 0,
        level: change === 0 ? duration : 0,
        down: change < 0 ? duration : 0,
      });
      t += duration;
      s = to;
      v = end;
      continue;
    }

    // A distance stretch: accelerate toward the cap, hold, brake onto the mark.
    const length: number = stretch.length;
    const cap: number = stretch.cap;
    if (length <= 0)
      return fail(`${axis}.length`, length, `stretch ${k}'s length ${length} is not positive`, "Use a positive stretch length.");
    if (cap <= 0 || cap < v || cap < end)
      return fail(`${axis}.cap`, cap,
        `stretch ${k}'s cap ${cap} is not positive or lies below its entry ${v} or its mark ${end}`,
        "Place the speed cap at or above the entry speed and the exit mark.",
      );
    // A stretch entered at its cap never speeds up and one that ends at it never slows; each reads only the rate it uses, and its peak is its cap.
    const rises: boolean = v < cap;
    const falls: boolean = end < cap;
    // A rate the stretch does not use still labels its empty phase when given, so a profile with both rates lays as it always has.
    if (rises && props.acceleration === undefined) return missingRate("acceleration", k);
    if (falls && props.deceleration === undefined) return missingRate("deceleration", k);
    const a: number = props.acceleration ?? 0;
    const b: number = props.deceleration ?? 0;
    const highest: number = rises ? Math.sqrt(v * v + 2 * a * length) : v;
    const lowest: number = falls
      ? Math.sqrt(Math.max(0, v * v - 2 * b * length))
      : v;
    if (end < lowest || end > highest)
      return fail(`${axis}.speed`, end,
        `stretch ${k}'s mark ${end} lies outside the ${lowest} to ${highest} m/s its length reaches`,
        "Use a reachable speed mark or lengthen the stretch.",
      );
    const peak: number =
      rises && falls
        ? Math.min(
            cap,
            Math.sqrt(
              (2 * length * a * b + b * v * v + a * end * end) / (a + b),
            ),
          )
        : cap;
    const up: number = rises ? (peak - v) / a : 0;
    const down: number = falls ? (peak - end) / b : 0;
    const upDistance: number = ((v + peak) * up) / 2;
    const downDistance: number = ((peak + end) * down) / 2;
    const level: number = (length - upDistance - downDistance) / peak;
    const finish: number = s + length;
    const cruising: number = t + up;
    const braking: number = cruising + level;
    phases.push(
      {
        start: t,
        end: cruising,
        from: s,
        to: s + upDistance,
        speed: v,
        acceleration: a,
        anchor: "start",
        stretch: k,
      },
      {
        start: cruising,
        end: braking,
        from: s + upDistance,
        to: finish - downDistance,
        speed: peak,
        acceleration: 0,
        anchor: "start",
        stretch: k,
      },
      {
        start: braking,
        end: braking + down,
        from: finish - downDistance,
        to: finish,
        speed: end,
        acceleration: -b,
        anchor: "end",
        stretch: k,
      },
    );
    stretches.push({
      start: t,
      end: braking + down,
      from: s,
      to: finish,
      peak,
      up,
      level,
      down,
    });
    t = braking + down;
    s = finish;
    v = end;
  }

  return { success: true, value: profile() };

  function profile(): IAutoMovieSpeedProfile.IProfile {
  const length: number = s;
  const first: number = props.start;
  const last: number = t;
  const moving: readonly IMotionSpeedMoving[] = phases.map(
    prepareMotionSpeedMoving,
  );
  const arrivals: readonly ((distance: number) => number)[] =
    phases.map(prepareMotionSpeedArrival);
  const inTime: IMotionSpeedReaching = prepareMotionSpeedReachingPhases(
    phases.map(({ end }: IAutoMovieSpeedProfile.IPhase): number => end),
  );
  const inDistance: IMotionSpeedReaching = prepareMotionSpeedReachingPhases(
    phases.map(({ to }: IAutoMovieSpeedProfile.IPhase): number => to),
  );
  const phaseAfter: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      inTime.ends.length,
      (index: number): number => inTime.ends[index]!,
    );
  const phaseReaching: (distance: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
      inDistance.ends.length,
      (index: number): number => inDistance.ends[index]!,
    );
  function at(t: number): IAutoMovieSpeedProfile.IState {
    // Held at the start before the first second, then moving at the start speed from it.
    if (t < first) return { distance: 0, speed: 0, acceleration: 0 };
    if (phases.length === 0 || t === first)
      return { distance: 0, speed: props.speed, acceleration: 0 };
    const clamped: number = Math.min(last, t);
    // The last second is the last phase's that reaches it.
    const index: number =
      inTime.phases[
        Math.min(inTime.phases.length - 1, phaseAfter(clamped))
      ]!;
    return {
      ...moving[index]!(clamped),
      acceleration: t > last ? 0 : phases[index]!.acceleration,
    };
  }
  function when(distance: number): number {
    const d: number = Math.max(0, Math.min(length, distance));
    const index: number | undefined = inDistance.phases[phaseReaching(d)];
    if (index === undefined) return phases.length === 0 ? first : last;
    return arrivals[index]!(d);
  }
  return {
    phases,
    stretches,
    start: first,
    end: last,
    length,
    peak: stretches.reduce(
      (most: number, stretch: IAutoMovieSpeedProfile.IStretch): number =>
        Math.max(most, stretch.peak),
      props.speed,
    ),
    at,
    when,
  };
  }
}
