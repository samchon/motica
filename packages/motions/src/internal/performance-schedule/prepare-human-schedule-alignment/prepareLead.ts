import type {
  IAutoMovieIntent,
  IAutoMovieError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { preparePlaceHumanIntent } from "../../action-placement/preparePlaceHumanIntent";
import type { IHumanPlacedPrefix } from "../../frame-composition/IHumanPlacedPrefix";
import type { HumanMeetingIndex } from "../../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Measure a trial's lead and roll back the mutual timings it recorded. */
export function prepareLead(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  instant: string,
  entries: readonly IAutoMovieScheduleEntry[],
  meetings: HumanMeetingIndex,
  prefixes: Map<IAutoMovieMotionHumanSegment.IPerson, IHumanPlacedPrefix>,
): (start: number) => IAutoMovieResult<number, IAutoMovieMotionError | IAutoMovieError.Mapper["schedule"], null> {
  const place = preparePlaceHumanIntent(self, intent, entries, true, meetings, prefixes);
  return (start: number) => {
    const recorded: number = meetings.records.length;
    const timings: number = self.timings.length;
    let trial: ReturnType<typeof place>;
    try {
      trial = place(start);
    } finally {
      meetings.truncate(recorded);
      self.timings.length = timings;
    }
    if (!trial.success) return { ...trial, value: null };
    const timing = trial.value;
    const second: number | undefined =
      (timing.events ?? []).find(
        (e: IAutoMovieMotionEvent): boolean => e.name === instant,
      )?.time ??
      (instant === "start" ? 0 : instant === "end" ? timing.duration : undefined);
    if (second === undefined)
      return { success: false, value: null, errors: [toHumanMotionError({
          kind: "parameter",
          axis: "sync",
          value: instant,
          feasible: {
            kind: "alternatives",
            values: [
              "start",
              ...(timing.events ?? []).map(
                (e: IAutoMovieMotionEvent): string => e.name,
              ),
              "end",
            ],
          },
          reason: `${intent.capability} has no instant named ${instant}`,
          fix: "align one of the instants the action has",
      }, start)] };
    return { success: true, value: second };
  };
}
