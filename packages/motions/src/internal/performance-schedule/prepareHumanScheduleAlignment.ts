import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanSegment,
  IAutoMovieScheduleAlignment,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../law/AutoMovieMotionHumanRefusal";
import type { IHumanPlacedPrefix } from "../frame-composition/IHumanPlacedPrefix";
import type { HumanMeetingIndex } from "../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { readHumanPerformancePerson } from "../human-performance-reading/readHumanPerformancePerson";
import { warnHumanRefusal } from "../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { HUMAN_SCHEDULE_CUT_TOLERANCE } from "./HUMAN_SCHEDULE_CUT_TOLERANCE";
import { prepareLead } from "./prepare-human-schedule-alignment/prepareLead";

/**
 * Find a start whose planned event reaches the target clock. A bracket only
 * qualifies when its recomputed event meets the schedule tolerance.
 */
export function prepareHumanScheduleAlignment(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  instant: string,
  context: IAutoMovieScheduleAlignment,
  meetings: HumanMeetingIndex,
  prefixes: Map<IAutoMovieMotionHumanSegment.IPerson, IHumanPlacedPrefix>,
): (target: number) => number {
  const person: IAutoMovieMotionHumanSegment.IPerson =
    readHumanPerformancePerson(self, intent.subject);
  const previous: IAutoMovieMotionHumanSegment | undefined =
    intent.parameters?.over === true ? undefined : person.segments.at(-1);
  const floor: number = Math.max(0, previous?.entryTime ?? 0);
  const leadAt: (start: number) => number = prepareLead(
    self,
    intent,
    instant,
    context.entries,
    meetings,
    prefixes,
  );
  return (target: number): number => {
    let start: number = target;
    let planned: number = target;
    let lead: number = 0;
    let early: number | undefined;
    let late: number | undefined;

    // Start with the fixed point: try the target minus the lead the previous
    // plan gave. Keep a measured bracket within the legal starts.
    const rounds: number =
      Math.ceil(Math.log2(Math.max(1, Math.abs(target - floor) / HUMAN_SCHEDULE_CUT_TOLERANCE))) + 1;
    let moved: number = Infinity;
    for (let round: number = 0; round < rounds; ++round) {
      planned = Math.max(floor, start);
      lead = leadAt(planned);
      start = target - lead;
      moved = Math.abs(Math.max(floor, start) - planned);
      if (moved === 0) break;
      if (planned < start && (late === undefined || planned < late))
        early = Math.max(early ?? planned, planned);
      if (planned > start && (early === undefined || planned > early))
        late = Math.min(late ?? planned, planned);
    }
    if (moved > HUMAN_SCHEDULE_CUT_TOLERANCE && early !== undefined && late !== undefined) {
      function errorAt(t: number): number {
        return t + leadAt(t) - target;
      }
      const before: number = errorAt(early);
      if (Math.abs(before) <= HUMAN_SCHEDULE_CUT_TOLERANCE) return early;
      const after: number = errorAt(late);
      if (Math.abs(after) <= HUMAN_SCHEDULE_CUT_TOLERANCE) return late;
      if (before < 0 && after > 0) {
        const candidate: number = AutoMovieEngineMath.bracketedRoot(
          (t: number): number => {
            const error: number = errorAt(t);
            return Math.abs(error) <= HUMAN_SCHEDULE_CUT_TOLERANCE ? 0 : error;
          },
          early,
          late,
          Number.EPSILON * Math.max(1, Math.abs(late)),
          rounds,
        );
        // A narrow sign bracket can enclose a discontinuity. Keep only the
        // exact trial whose recomputed event reaches the named instant.
        if (Math.abs(errorAt(candidate)) <= HUMAN_SCHEDULE_CUT_TOLERANCE) return candidate;
      }
    }
    if (moved > HUMAN_SCHEDULE_CUT_TOLERANCE) {
      warnHumanRefusal(
        new AutoMovieMotionHumanRefusal({
          kind: "cut",
          axis: "sync",
          value: target,
          feasible: null,
          reason: `${intent.capability}'s time to its ${instant} changes with its start and did not settle: after ${rounds} rounds its start still moved ${moved.toExponential(2)} s`,
          fix: "sync it to an instant its performer reaches at rest, or give the action before it more time",
        }),
      );
      return Math.max(floor, planned);
    }
    if (start < floor - 1e-9) {
      // The instants of the same name the anchor or track still offers: the
      // first one late enough is what the author can sync to instead.
      const anchor: IAutoMovieScheduleAlignment["anchor"] = context.anchor;
      const same: readonly IAutoMovieScheduleCue[] =
        anchor.event === undefined
          ? []
          : anchor.instants.filter(
              (cue: IAutoMovieScheduleCue): boolean =>
                cue.name === anchor.event,
            );
      const earliest: number = same.findIndex(
        (cue: IAutoMovieScheduleCue): boolean =>
          cue.time + anchor.offset >= floor + lead - 1e-9,
      );
      warnHumanRefusal(
        new AutoMovieMotionHumanRefusal({
          kind: "cut",
          axis: "sync",
          value: target,
          feasible: {
            kind: "range",
            minimum: Math.ceil((floor + lead) * 1000) / 1000,
            maximum: null,
            unit: "s",
          },
          reason: `${intent.capability} takes ${lead.toFixed(2)} s to reach its ${instant}, so to put it at ${target.toFixed(2)} s it would start at ${start.toFixed(2)} s, before ${
            previous === undefined || floor === 0
              ? "the film begins"
              : `${previous.name} begins at ${floor.toFixed(2)} s`
          }`,
          fix:
            same.length === 0
              ? "sync it to an instant no earlier than the feasible minimum, or shorten what its performer does before it"
              : earliest < 0
                ? `none of the ${same.length} ${anchor.event} instants of ${anchor.of} is late enough: sync it to another anchor or track, or shorten what its performer does before it`
                : `sync it to ${anchor.event} index ${earliest} of ${anchor.of} (${same[earliest]!.time.toFixed(3)} s), the earliest it can meet, or shorten what its performer does before it`,
        }),
      );
      return floor;
    }
    return planned;
  };
}
