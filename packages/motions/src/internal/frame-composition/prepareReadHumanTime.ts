import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Resolve an authored share or named event to seconds from the action start.
 */
export function prepareReadHumanTime(
  motion: Pick<IAutoMovieMotionHumanPrepared, "events" | "end">,
  filmTime?: number,
): (instant: number | string) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  return (instant: number | string): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    if (typeof instant === "number") return { success: true, value: instant * motion.end };
    const event: IAutoMovieMotionEvent | undefined = motion.events.find(
      (each: IAutoMovieMotionEvent): boolean => each.name === instant,
    );
    if (event === undefined)
      return refuseHumanMotion({
        kind: "cut",
        axis: "event",
        value: instant,
        feasible: {
          kind: "alternatives",
          values: motion.events.map(
            (each: IAutoMovieMotionEvent): string => each.name,
          ),
        },
        reason: `the action publishes no event named ${instant}`,
        fix: "name one of the action's events, or give the instant as a share from 0 to 1",
      }, filmTime);
    return { success: true, value: event.time };
  };
}
