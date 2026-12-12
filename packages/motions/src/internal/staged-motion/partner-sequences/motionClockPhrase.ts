import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionPhraseDurations,
} from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { motionClockResult } from "../../phase-clock/motionClockResult";

/**
 * A clock with the standard instants of a phrase in time order: `start`,
 * `ready`, `strokeStart`, `stroke` (the instant of contact or of greatest
 * extent), `strokeEnd`, `relax`, `end`, the synchronisation points BML 1.0
 * gives every behaviour. A phase of no length puts its two instants at
 * one time, so every phrase has every name and two actions can be aligned by
 * any of them.
 * @param durations The six phase lengths.
 * @param filmTime Film second at which the phrase begins.
 * @returns The clock or each invalid duration in phase order.
 */
export function motionClockPhrase(
  durations: IAutoMovieMotionPhraseDurations,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> {
  const { prepare, delay = 0, attack, follow = 0, hold = 0, retract }: IAutoMovieMotionPhraseDurations = durations;
  const errors: IAutoMovieMotionError[] = [];
  for (const [name, length] of Object.entries({ prepare, delay, attack, follow, hold, retract })) {
    if (length >= 0) continue;
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: name,
      value: length,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `the ${name} phase has a negative length`,
      fix: "give the phase a nonnegative duration in seconds",
    }, filmTime));
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const ready: number = prepare;
  const strokeStart: number = ready + delay;
  const stroke: number = strokeStart + attack;
  const strokeEnd: number = stroke + follow;
  const relax: number = strokeEnd + hold;
  return motionClockResult(relax + retract, [
    { name: "ready", time: ready },
    { name: "strokeStart", time: strokeStart },
    { name: "stroke", time: stroke },
    { name: "strokeEnd", time: strokeEnd },
    { name: "relax", time: relax },
  ], filmTime);
}
