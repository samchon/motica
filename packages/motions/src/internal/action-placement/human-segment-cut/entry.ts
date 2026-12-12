import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanInterruptRow,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { matches } from "./matches";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** The target's entry in local seconds, at its earliest matching phase event. */
export function entry(
  motion: Pick<IAutoMovieMotionHumanPrepared, "events" | "end">,
  cut: IAutoMovieMotionHumanInterruptRow,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const marker: string | undefined =
    cut.kind === "phase" ? cut.marker : undefined;
  const target: string | number = marker ?? cut.entry;
  if (typeof target === "number") return { success: true, value: target * motion.end };
  let first: IAutoMovieMotionEvent | undefined;
  for (const event of motion.events)
    if (
      (marker === undefined ? event.name === target : matches(event.name, marker)) &&
      (first === undefined || event.time < first.time)
    )
      first = event;
  if (first === undefined)
    return { success: false, value: null, errors: [toHumanMotionError({
      kind: "cut",
      axis: "event",
      value: target,
      feasible: {
        kind: "alternatives",
        values: motion.events.map(({ name }: IAutoMovieMotionEvent): string => name),
      },
      reason: marker === undefined
        ? `the action publishes no event named ${target}`
        : `the target action publishes no phase marker ${marker}`,
      fix: marker === undefined
        ? "name one of the action's events, or give the instant as a share from 0 to 1"
        : "use a marker published by both actions",
    })] };
  return { success: true, value: first.time };
}
