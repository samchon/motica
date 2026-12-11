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
  const wait: number = durations.delay ?? 0;
  const follow: number = durations.follow ?? 0;
  const hold: number = durations.hold ?? 0;
  const errors: IAutoMovieMotionError[] = [];
  for (const name of ["prepare", "delay", "attack", "follow", "hold", "retract"] as const) {
    const length: number = durations[name] ?? 0;
    if (Number.isFinite(length) && length >= 0) continue;
    errors.push(toHumanMotionError({
      kind: "parameter",
      axis: name,
      value: length,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: length < 0 ? `the ${name} phase has a negative length` : `the ${name} phase needs a finite length`,
      fix: "give the phase a finite, nonnegative duration in seconds",
    }, filmTime));
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const ready: number = durations.prepare;
  const strokeStart: number = ready + wait;
  const stroke: number = strokeStart + durations.attack;
  const strokeEnd: number = stroke + follow;
  const relax: number = strokeEnd + hold;
  return motionClockResult(relax + durations.retract, [
    { name: "ready", time: ready },
    { name: "strokeStart", time: strokeStart },
    { name: "stroke", time: stroke },
    { name: "strokeEnd", time: strokeEnd },
    { name: "relax", time: relax },
  ], filmTime);
}
