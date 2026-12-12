import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { MOTION_CLOCK_END } from "./MOTION_CLOCK_END";
import { MOTION_CLOCK_START } from "./MOTION_CLOCK_START";
import { prepareMotionIntervalLinear } from "./prepareMotionIntervalLinear";

/** Admit a clock's boundaries and report each invalid name and time in input order. */
export function motionClockResult(
  end: number,
  instants: readonly IAutoMovieMotionClockInstant[],
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  if (end <= 0)
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: "end",
      value: end,
      reason: "A clock lasts a positive time",
      fix: "Give the clock a positive duration in seconds.",
    }, filmTime));
  const named: Map<string, IAutoMovieMotionClockInstant> = new Map([
    [MOTION_CLOCK_START, { name: MOTION_CLOCK_START, time: 0 }],
    [MOTION_CLOCK_END, { name: MOTION_CLOCK_END, time: end }],
  ]);
  const sorted: IAutoMovieMotionClockInstant[] = [];
  for (const [index, instant] of instants.entries()) {
    const name: string = instant.name;
    if (named.has(name))
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `instants[${index}].name`,
        value: name,
        reason: `A clock names "${name}" once`,
        fix: "Give each instant a distinct name other than start and end.",
      }, filmTime));
    const time: number = instant.time;
    if (time < 0 || (end > 0 && time > end + 1e-9))
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `instants[${index}].time`,
        value: time,
        reason: `The instant "${name}" lies outside the clock's duration`,
        fix: "Place the instant between the start and end of the clock.",
      }, filmTime));
    const owned: IAutoMovieMotionClockInstant = {
      name,
      time: Math.min(end, time),
    };
    named.set(name, owned);
    sorted.push(owned);
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  sorted.sort((a: IAutoMovieMotionClockInstant, b: IAutoMovieMotionClockInstant): number => a.time - b.time);
  function at(name: string): number {
    const owned: IAutoMovieMotionClockInstant | undefined = named.get(name);
    if (owned?.name === name) return owned.time;
    // The public instant records can be renamed while keeping their identity.
    let time: number | undefined;
    for (const instant of named.values())
      if (instant.name === name) {
        time = instant.time;
        break;
      }
    if (time === undefined)
      throw new Error(`The clock has no instant "${name}"`);
    return time;
  }
  function linear(start: string, end: string): (t: number) => number {
    return prepareMotionIntervalLinear(at(start), at(end));
  }
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  function progress(start: string, end: string): (t: number) => number {
    const ratio: (t: number) => number = linear(start, end);
    return (t: number): number => share(ratio(t));
  }
  function envelope(
    rise: readonly [string, string],
    fall: readonly [string, string],
  ): (t: number) => number {
    const risen: (t: number) => number = progress(rise[0], rise[1]);
    const fallen: (t: number) => number = progress(fall[0], fall[1]);
    return (t: number): number => Math.max(0, risen(t) - fallen(t));
  }
  return { success: true, value: {
    end,
    instants: sorted,
    time: at,
    linear,
    ratio: progress,
    envelope,
    events: (): IAutoMovieMotionEvent[] =>
      sorted.map(
        (i: IAutoMovieMotionClockInstant): IAutoMovieMotionEvent => ({
          name: i.name,
          time: i.time,
        }),
      ),
  } };
}
