import type {
  AutoMovieMotionHumanActionKey,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Admit the motion clock and each event published on that clock. */
export function admitHumanEvents(
  name: AutoMovieMotionHumanActionKey,
  motion: IAutoMovieMotionHumanPrepared,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  if (!(motion.end >= 0)) return {
    success: false,
    value: null,
    errors: [toHumanMotionError({
      kind: "parameter",
      axis: "duration",
      value: motion.end,
      feasible: { kind: "range", minimum: 0, maximum: null, unit: "s" },
      reason: `the ${name}'s duration must be nonnegative`,
      fix: "give the action a duration at or above zero seconds",
    })],
  };
  const errors: IAutoMovieMotionError[] = [];
  for (const event of motion.events)
    if (!(event.time >= -1e-9 && event.time <= motion.end + 1e-9))
      errors.push(toHumanMotionError({
        kind: "parameter",
        axis: "events",
        value: event.time,
        feasible: { kind: "range", minimum: 0, maximum: motion.end, unit: "s" },
        reason: `the ${name}'s event "${event.name}" falls at ${event.time} s, outside its ${motion.end.toFixed(3)} s`,
        fix: "place every event within its action, between zero and its duration in seconds",
      }));
  return errors.length === 0
    ? { success: true, value: motion }
    : { success: false, value: motion, errors };
}
