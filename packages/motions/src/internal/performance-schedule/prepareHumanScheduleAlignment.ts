import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieError,
  IAutoMovieIntent,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanSegment,
  IAutoMovieRootSearch,
  IAutoMovieScheduleAlignment,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import type { IHumanPlacedPrefix } from "../frame-composition/IHumanPlacedPrefix";
import type { HumanMeetingIndex } from "../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { readHumanPerformancePerson } from "../human-performance-reading/readHumanPerformancePerson";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { HUMAN_SCHEDULE_CUT_TOLERANCE } from "./HUMAN_SCHEDULE_CUT_TOLERANCE";
import { prepareLead } from "./prepare-human-schedule-alignment/prepareLead";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Find a start whose planned event reaches the target clock. A bracket only
 * qualifies when its measured event meets the schedule tolerance.
 */
export function prepareHumanScheduleAlignment(
  self: IHumanPerformanceState,
  intent: IAutoMovieIntent,
  instant: string,
  context: IAutoMovieScheduleAlignment,
  meetings: HumanMeetingIndex,
  prefixes: Map<IAutoMovieMotionHumanSegment.IPerson, IHumanPlacedPrefix>,
): (target: number) => IAutoMovieResult<number, IAutoMovieMotionError | IAutoMovieError.Mapper["schedule"], null> {
  const person: IAutoMovieMotionHumanSegment.IPerson =
    readHumanPerformancePerson(self, intent.subject);
  const previous: IAutoMovieMotionHumanSegment | undefined =
    intent.parameters?.over === true ? undefined : person.segments.at(-1);
  const floor: number = Math.max(0, previous?.entryTime ?? 0);
  const leadAt = prepareLead(
    self,
    intent,
    instant,
    context.entries,
    meetings,
    prefixes,
  );
  return (target: number) => {
    // A real on-demand placement may extend the prefix during a lead trial.
    // Share repeated measurements only while the committed entries agree.
    const leads: Map<number, ReturnType<typeof leadAt>> = new Map();
    let placed: number = context.entries.length;
    function measured(start: number): ReturnType<typeof leadAt> {
      const before: number = context.entries.length;
      if (placed !== before) {
        leads.clear();
        placed = before;
      }
      const saved = leads.get(start);
      if (saved !== undefined) return saved;
      const lead = leadAt(start);
      if (context.entries.length === before) leads.set(start, lead);
      return lead;
    }
    let start: number = target;
    let planned: number = target;
    let lead: number = 0;
    let early: number | undefined;
    let late: number | undefined;
    let attempted: IAlignmentBracket | undefined;

    // Start with the fixed point: try the target minus the lead the previous
    // plan gave. Keep a measured bracket within the legal starts.
    const rounds: number =
      Math.ceil(Math.log2(Math.max(1, Math.abs(target - floor) / HUMAN_SCHEDULE_CUT_TOLERANCE))) + 1;
    let moved: number = Infinity;
    for (let round: number = 0; round < rounds; ++round) {
      planned = Math.max(floor, start);
      const measure = measured(planned);
      if (!measure.success) return measure;
      lead = measure.value;
      start = target - lead;
      moved = Math.abs(Math.max(floor, start) - planned);
      if (moved <= HUMAN_SCHEDULE_CUT_TOLERANCE) break;
      if (planned < start && (late === undefined || planned < late))
        early = Math.max(early ?? planned, planned);
      if (planned > start && (early === undefined || planned > early))
        late = Math.min(late ?? planned, planned);
      // Once two measured starts straddle the event, use the existing
      // safeguarded interpolation. A failed first bracket leaves the
      // remaining fixed-point trials to improve its endpoints.
      if (
        early !== undefined &&
        late !== undefined &&
        attempted === undefined
      ) {
        attempted = { early, late };
        const aligned = align(early, late);
        if (aligned !== undefined) return aligned;
      }
    }
    if (
      moved > HUMAN_SCHEDULE_CUT_TOLERANCE &&
      early !== undefined &&
      late !== undefined &&
      (attempted?.early !== early || attempted?.late !== late)
    ) {
      const aligned = align(early, late);
      if (aligned !== undefined) return aligned;
    }
    function align(early: number, late: number): ReturnType<typeof leadAt> | undefined {
      function errorAt(t: number): ReturnType<typeof leadAt> {
        const at = measured(t);
        return at.success ? { success: true, value: t + at.value - target } : at;
      }
      const before = errorAt(early);
      if (!before.success) return before;
      if (Math.abs(before.value) <= HUMAN_SCHEDULE_CUT_TOLERANCE)
        return { success: true, value: early };
      const after = errorAt(late);
      if (!after.success) return after;
      if (Math.abs(after.value) <= HUMAN_SCHEDULE_CUT_TOLERANCE)
        return { success: true, value: late };
      if (before.value >= 0 || after.value <= 0) return undefined;
      let stopped: ReturnType<typeof leadAt> | undefined;
      const candidate: IAutoMovieRootSearch = AutoMovieEngineMath.bracketedRootSearch(
        (t: number): number | null => {
          const trial = errorAt(t);
          if (!trial.success) {
            stopped = trial;
            return null;
          }
          return Math.abs(trial.value) <= HUMAN_SCHEDULE_CUT_TOLERANCE ? 0 : trial.value;
        },
        early,
        late,
        Number.EPSILON * Math.max(1, Math.abs(late)),
        rounds,
      );
      if (stopped !== undefined) return stopped;
      // A narrow sign bracket can enclose a discontinuity. Keep only the
      // exact trial whose measured event reaches the named instant.
      if (candidate.success && typeof candidate.value === "number") {
        const trial = errorAt(candidate.value);
        if (!trial.success) return trial;
        if (Math.abs(trial.value) <= HUMAN_SCHEDULE_CUT_TOLERANCE)
          return { success: true, value: candidate.value };
      }
      return undefined;
    }
    if (moved > HUMAN_SCHEDULE_CUT_TOLERANCE)
      return { success: false, value: null, errors: [toHumanMotionError({
          kind: "cut",
          axis: "sync",
          value: target,
          feasible: null,
          reason: `${intent.capability}'s time to its ${instant} changes with its start and did not settle: after ${rounds} rounds its start still moved ${moved.toExponential(2)} s`,
          fix: "sync it to an instant its performer reaches at rest, or give the action before it more time",
      }, target)] };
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
      return { success: false, value: null, errors: [toHumanMotionError({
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
      }, target)] };
    }
    return { success: true, value: planned };
  };
}

/** The sampled film seconds enclosing an alignment. */
interface IAlignmentBracket {
  early: number;
  late: number;
}
