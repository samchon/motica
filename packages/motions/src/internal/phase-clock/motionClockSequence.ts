import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionClockPhase,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { motionClockResult } from "./motionClockResult";

/**
 * A clock from phases laid end to end: each phase's name is the instant that
 * opens it, and the duration is the sum of the lengths.
 * Parameter phases: The phases in order.
 * Returns: The clock, or the phase lengths and named instants it cannot admit.
 */
export function motionClockSequence(
  phases: readonly IAutoMovieMotionClockPhase[],
  filmTime?: number,
): IAutoMovieResult<IAutoMovieMotionClock, IAutoMovieMotionError, null> {
  const errors: IAutoMovieMotionError[] = [];
  const instants: IAutoMovieMotionClockInstant[] = [];
  let time: number = 0;
  for (const [index, phase] of phases.entries()) {
    if (phase.duration < 0)
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: `phases[${index}].duration`,
        value: phase.duration,
        reason: `The phase "${phase.name}" has a negative length`,
        fix: "Give the phase a nonnegative duration in seconds.",
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      }, filmTime));
    instants.push({ name: phase.name, time: time });
    time += phase.duration;
  }
  return errors.length === 0
    ? motionClockResult(time, instants, filmTime)
    : { success: false, value: null, errors };
}
