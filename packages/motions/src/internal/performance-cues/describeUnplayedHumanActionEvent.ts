import type { IAutoMovieScheduleCue } from "@automovie/interface";

/** Explain a missed cue with the action's stop second and planned event second. */
export function describeUnplayedHumanActionEvent(
  of: string,
  event: IAutoMovieScheduleCue,
  end: number,
): string {
  return `${of} stopped at ${end.toFixed(3)} s, before its planned ${event.name} at ${event.time.toFixed(3)} s, so that event is never played`;
}
