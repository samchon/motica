import { AutoMovieEngineSchedule } from "@automovie/engine";
import type {
  IAutoMovieComposition,
  IAutoMovieIntent,
  IAutoMovieIntentTiming,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanRefusal,
  IAutoMovieMotionHumanSegment,
  IAutoMovieSchedule,
  IAutoMovieScheduleAlignment,
  IAutoMovieScheduleContext,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../law/AutoMovieMotionHumanRefusal";
import {
  findHumanAnchor,
  readHumanPerformanceWhere,
} from "../action-placement";
import { preparePlaceHumanIntent } from "../action-placement/preparePlaceHumanIntent";
import type { IHumanPlacedPrefix } from "../frame-composition/IHumanPlacedPrefix";
import { cutHolds as humanPerformanceContactsCutHolds } from "../human-contact-windows/human-performance-contacts/cutHolds";
import { instants as humanHitTrackInstants } from "../human-hit-resolution/human-hit-track/instants";
import type { HumanMeetingIndex } from "../human-performance-reading/human-performance-meeting/HumanMeetingIndex";
import { finish as humanPerformanceOverlaysFinish } from "../human-performance-reading/human-performance-overlays/finish";
import { readHumanPerformancePerson } from "../human-performance-reading/readHumanPerformancePerson";
import { warnHumanRefusal } from "../human-refusal-diagnostics/warnHumanRefusal";
import { describeUnplayedHumanActionEvent } from "../performance-cues/describeUnplayedHumanActionEvent";
import { findAbandonedHumanActionEvent } from "../performance-cues/findAbandonedHumanActionEvent";
import { recordPlacedHumanActionEvents } from "../performance-cues/recordPlacedHumanActionEvents";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { IHumanScheduleActiveSpan } from "./IHumanScheduleActiveSpan";
import { createHumanScheduleRefusal } from "./createHumanScheduleRefusal";
import { prepareHumanScheduleAlignment } from "./prepareHumanScheduleAlignment";
import { readHumanScheduleLatency } from "./readHumanScheduleLatency";
import { readHumanScheduleProximity } from "./readHumanScheduleProximity";
import { cuedLayers } from "./resolve-human-performance-schedule/cuedLayers";
import { prepareAdditionalDisplay } from "./resolve-human-performance-schedule/prepareAdditionalDisplay";

/**
 * Place a performance on the film clock with scoped timing demand. Report
 * scheduler refusals with occurrence context and preserve callback errors.
 * Parameter self: The performance's state.
 * Parameter input: The performance's input.
 * Parameter meetings: The state's meeting records and their index.
 * Returns: The resolved schedule.
 */
export function resolveHumanPerformanceSchedule(
  self: IHumanPerformanceState,
  input: IAutoMovieMotionHumanPerformance.IInput,
  meetings: HumanMeetingIndex,
  composition: IAutoMovieComposition = input.composition,
): IAutoMovieSchedule {
  const certifiedStops: Map<IAutoMovieIntent, IAutoMovieMotionHumanSegment> =
    new Map();
  // Each performer's composed prefix, as this resolution's last append left it.
  const prefixes: Map<IAutoMovieMotionHumanSegment.IPerson, IHumanPlacedPrefix> =
    new Map();
  const additionalDisplay: (subject: string) => boolean =
    prepareAdditionalDisplay(composition, input.layers);
  const fallbackEvents: Map<string, string[]> =
    collectReferencedAnchorEvents(composition);
  const result = AutoMovieEngineSchedule.resolveResult(composition, {
    timing: (
      intent: IAutoMovieIntent,
      context: IAutoMovieScheduleContext,
    ): IAutoMovieIntentTiming => {
      const where: IAutoMovieMotionHumanRefusal.IWhere =
        readHumanPerformanceWhere(self, intent);
      // A read of a person whose actions a later part of an open group
      // holds places that part first, through the resolver's demand;
      // the previous timing's demand comes back after a nested one.
      const outer: IHumanPerformanceState["demand"] =
        self.demand;
      const outerHorizon: IHumanPerformanceState["horizon"] =
        self.horizon;
      const outerAnchored: IHumanPerformanceState["demandAnchor"] =
        self.demandAnchor;
      const outerMeeting: IHumanPerformanceState["meeting"] =
        self.meeting;
      self.demand = context.demand;
      self.horizon = context.horizon;
      self.demandAnchor = context.demandAnchor;
      self.meeting = context.meeting;
      try {
        return AutoMovieMotionHumanRefusal.located(
          where,
          (): IAutoMovieIntentTiming =>
            preparePlaceHumanIntent(
              self,
              intent,
              context.entries,
              false,
              meetings,
              prefixes,
              fallbackEvents,
            )(context.start),
        );
      } catch (error) {
        if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
        warnHumanRefusal(error.locate(where));
        return { duration: 0.5, events: [] };
      } finally {
        self.demand = outer;
        self.horizon = outerHorizon;
        self.demandAnchor = outerAnchored;
        self.meeting = outerMeeting;
      }
    },
    until: (
      intent: IAutoMovieIntent,
      placed: IHumanScheduleActiveSpan,
    ): number | undefined => {
      if (self.placement?.recorded !== undefined)
        self.placement.unrecordedSubjects?.add(intent.subject);
      try {
        return readHumanScheduleProximity(
          self,
          intent,
          placed,
          additionalDisplay,
          certifiedStops,
        );
      } catch (error) {
        if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
        warnHumanRefusal(
          error.locate(readHumanPerformanceWhere(self, intent)),
        );
        return undefined;
      }
    },
    state: (entry: IAutoMovieScheduleEntry): void => {
      try {
        const stopped: IAutoMovieMotionHumanSegment | undefined =
          certifiedStops.get(entry.intent);
        if (stopped !== undefined) {
          certifiedStops.delete(entry.intent);
          // Later candidates read the cut display, including the hold after
          // its closing second, while the rest of the schedule is placed.
          stopped.end = entry.end;
        }
        const overlay: boolean = self.riding[entry.index] === true;
        const recordsLayerEvents: boolean =
          !overlay && (input.layers?.[entry.subject]?.length ?? 0) > 0;
        if (!overlay && !recordsLayerEvents && entry.cut === undefined) return;
        const person: IAutoMovieMotionHumanSegment.IPerson =
          readHumanPerformancePerson(self, entry.subject);
        if (recordsLayerEvents)
          recordPlacedHumanActionEvents(self, person, entry);
        if (!overlay && entry.cut === undefined) return;
        if (overlay) humanPerformanceOverlaysFinish(person, entry);
        if (entry.cut !== undefined)
          humanPerformanceContactsCutHolds(person, entry.index, entry.end);
      } catch (error) {
        if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
        warnHumanRefusal(error);
      }
    },
    realizedEnd: (entry: IAutoMovieScheduleEntry): number | undefined =>
      self.clipped[entry.index],
    // A struck subject's hits are a track computed from what is placed.
    instants: (of: string): readonly IAutoMovieScheduleCue[] | undefined =>
      humanHitTrackInstants(self, of),
    cues: {
      ...self.cues,
      ...cuedLayers(self),
    },
    align: (
      intent: IAutoMovieIntent,
      instant: string,
      target: number,
      context: IAutoMovieScheduleAlignment,
    ): number => {
      const where: IAutoMovieMotionHumanRefusal.IWhere =
        readHumanPerformanceWhere(self, intent);
      try {
        return AutoMovieMotionHumanRefusal.located(where, (): number =>
          prepareHumanScheduleAlignment(
            self,
            intent,
            instant,
            context,
            meetings,
            prefixes,
          )(
            target +
              readHumanScheduleLatency(self, intent, context, where),
          ),
        );
      } catch (error) {
        if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
        warnHumanRefusal(error.locate(where));
        return Math.max(0, target);
      }
    },
  });
  if (result.success) return result.value;
  if (result.type === "callback") {
    if (result.error instanceof AutoMovieMotionHumanRefusal) {
      warnHumanRefusal(result.error);
      return buildFallbackSchedule(self);
    }
    throw result.error;
  }
  const refusal: Error = createHumanScheduleRefusal(
    result.error,
    (subject: string, capability: string): number =>
      readHumanPerformanceWhere(self, { subject, capability })
        .instance,
    (of: string, event: string): string | undefined => {
      const placed:
        | IAutoMovieMotionHumanPerformanceState.IPlacedSubject
        | undefined = findHumanAnchor(self, of);
      if (placed === undefined) return undefined;
      const lost: IAutoMovieScheduleCue | undefined =
        findAbandonedHumanActionEvent(
          placed,
          placed.end,
          event,
          result.site.ordinal ?? 0,
        );
      return lost === undefined
        ? undefined
        : describeUnplayedHumanActionEvent(of, lost, placed.end);
    },
  );
  if (refusal instanceof AutoMovieMotionHumanRefusal) {
    warnHumanRefusal(refusal);
    return buildFallbackSchedule(self);
  }
  throw refusal;
}

/** Collect every event name referenced on each anchor so fallback segments satisfy downstream sync/cut lookups. */
function collectReferencedAnchorEvents(
  composition: IAutoMovieComposition,
): Map<string, string[]> {
  const byAnchor: Map<string, Set<string>> = new Map();
  function record(anchor: string, event: string | undefined): void {
    if (event === undefined || event === "" || event === "start" || event === "end")
      return;
    let events: Set<string> | undefined = byAnchor.get(anchor);
    if (events === undefined) {
      events = new Set<string>();
      byAnchor.set(anchor, events);
    }
    events.add(event);
  }
  function walk(node: IAutoMovieComposition): void {
    if (node.type === "at") {
      record(node.anchor, node.event);
      walk(node.part);
    } else if (node.type === "intent") {
      if (node.intent.until?.type === "anchor-event")
        record(node.intent.until.of, node.intent.until.event);
    } else {
      for (const part of node.parts) walk(part);
    }
  }
  walk(composition);
  return new Map(
    [...byAnchor.entries()].map(
      ([anchor, events]: [string, Set<string>]): [string, string[]] => [
        anchor,
        [...events],
      ],
    ),
  );
}

/** Build a valid schedule from already-placed segments if the scheduler refused a node. */
function buildFallbackSchedule(
  self: IHumanPerformanceState,
): IAutoMovieSchedule {
  const entries: IAutoMovieScheduleEntry[] = [];
  let end: number = 0;
  for (const person of self.people) {
    for (const segment of [...person.segments, ...person.overlays]) {
      const segmentEnd: number = Number.isFinite(segment.end)
        ? segment.end
        : segment.entryTime + segment.motion.end;
      if (segmentEnd > end) end = segmentEnd;
      entries.push({
        index: segment.entry,
        subject: person.performer.subject,
        intent: {
          subject: person.performer.subject,
          capability: segment.name,
          ...(segment.id !== segment.name ? { anchor: segment.id } : {}),
        },
        start: segment.entryTime,
        end: segmentEnd,
        events: segment.motion.events.map((event) => ({
          name: event.name,
          time: segment.offset + event.time,
        })),
      });
    }
  }
  entries.sort(
    (a: IAutoMovieScheduleEntry, b: IAutoMovieScheduleEntry): number =>
      a.index - b.index,
  );
  return { entries, end };
}
