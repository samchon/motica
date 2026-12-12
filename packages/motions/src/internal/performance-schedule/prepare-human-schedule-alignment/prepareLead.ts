import type {
  IAutoMovieIntent,
  IAutoMovieIntentTiming,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../../law/AutoMovieMotionHumanRefusal";
import { preparePlaceHumanIntent } from "../../action-placement/preparePlaceHumanIntent";
import type { IHumanPlacedPrefix } from "../../frame-composition/IHumanPlacedPrefix";
import type { HumanMeetingIndex } from "../../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { warnHumanRefusal } from "../../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";

/** Measure a trial's lead and roll back the mutual timings it recorded. */
export function prepareLead(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  instant: string,
  entries: readonly IAutoMovieScheduleEntry[],
  meetings: HumanMeetingIndex,
  prefixes: Map<IAutoMovieMotionHumanSegment.IPerson, IHumanPlacedPrefix>,
): (start: number) => number {
  const place: (start: number) => IAutoMovieIntentTiming =
    preparePlaceHumanIntent(self, intent, entries, true, meetings, prefixes);
  return (start: number): number => {
    const recorded: number = meetings.records.length;
    const timings: number = self.timings.length;
    const timing: IAutoMovieIntentTiming = place(start);
    meetings.truncate(recorded);
    self.timings.length = timings;
    const second: number | undefined =
      (timing.events ?? []).find(
        (e: IAutoMovieMotionEvent): boolean => e.name === instant,
      )?.time ??
      (instant === "start" ? 0 : instant === "end" ? timing.duration : undefined);
    if (second === undefined) {
      warnHumanRefusal(
        new AutoMovieMotionHumanRefusal({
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
        }),
      );
      return 0;
    }
    return second;
  };
}
