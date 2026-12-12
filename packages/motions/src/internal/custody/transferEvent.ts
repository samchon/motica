import type { IAutoMovieMotionError, IAutoMovieMotionEvent, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/** Reuse a named phase event only when it records this exact transfer. */
export function transferEvent(
  events: readonly IAutoMovieMotionEvent[],
  name: "taken" | "released",
  time: number,
  filmTime?: number,
): IAutoMovieResult<readonly IAutoMovieMotionEvent[], IAutoMovieMotionError, null> {
  const event: IAutoMovieMotionEvent | undefined = events.find(
    (event: IAutoMovieMotionEvent): boolean => event.name === name,
  );
  if (event === undefined) return { success: true, value: [{ name, time }] };
  if (Math.abs(event.time - time) > 1e-9)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "time",
      value: time,
      reason: `the "${name}" event is at ${event.time} s and custody changes at ${time} s`,
      fix: "align the event and the transfer instant",
    }, filmTime);
  return { success: true, value: [] };
}
