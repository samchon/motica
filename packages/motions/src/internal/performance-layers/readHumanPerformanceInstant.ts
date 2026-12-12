import type {
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieMotionHumanScheduledInstantSource,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../law/AutoMovieMotionHumanRefusal";
import { findHumanAnchor } from "../action-placement";
import { warnHumanRefusal } from "../human-refusal-diagnostics/warnHumanRefusal";
import {
  UNPLAYED_HUMAN_ACTION_EVENT_FIX,
} from "../performance-cues/UNPLAYED_HUMAN_ACTION_EVENT_FIX";
import {
  describeUnplayedHumanActionEvent,
} from "../performance-cues/describeUnplayedHumanActionEvent";
import { findAbandonedHumanActionEvent } from "../performance-cues/findAbandonedHumanActionEvent";
import { readPlayedHumanActionEvents } from "../performance-cues/readPlayedHumanActionEvents";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { findHumanLayer } from "./findHumanLayer";
import { normalizeHumanScheduledInstant } from "./normalizeHumanScheduledInstant";
import { readHumanLayerAnchors } from "./readHumanLayerAnchors";

/**
 * Resolve a film second or named occurrence. A placed action takes priority
 * over cue tracks and contributes events through its realized cut second.
 */
export function readHumanPerformanceInstant(
  self: IHumanPerformanceState,
  input: AutoMovieMotionHumanScheduledInstant,
  entries?: readonly IAutoMovieScheduleEntry[],
): number {
  const at: IAutoMovieMotionHumanScheduledInstantSource = normalizeHumanScheduledInstant(
    input,
  );
  if (at.type === "film") return at.time;
  const placed = findHumanAnchor(self, at.of);
  // A layer's instants are known once its window is placed; a layer later
  // in a person's list, or one that waits for an action, is not placed
  // yet when an earlier window asks for it.
  const waiting: readonly IAutoMovieScheduleCue[] | undefined =
    findHumanLayer(self, at.of)?.cues;
  const track: readonly IAutoMovieScheduleCue[] | undefined =
    self.cues[at.of] ??
    (waiting === undefined || waiting.length === 0 ? undefined : waiting);
  if (placed === undefined && track === undefined) {
    warnHumanRefusal(
      new AutoMovieMotionHumanRefusal({
        kind: "participant",
        axis: "of",
        value: at.of,
        feasible: {
          kind: "alternatives",
          values: [
            ...self.anchors.map(({ id }): string => id),
            ...Object.keys(self.cues),
            ...readHumanLayerAnchors(self, true),
          ],
        },
        reason:
          waiting === undefined
            ? `nothing is anchored ${at.of}, and no cue track or layer has that name`
            : `the layer anchored ${at.of} is not placed yet: its window waits for an action, or it comes later in its person's layers`,
        fix:
          waiting === undefined
            ? "name an action's anchor, a cue track or an anchored layer"
            : "name a layer given earlier in the list, or give that layer a window of film seconds and cue instants",
      }),
    );
    return Math.max(0, at.offset ?? 0);
  }
  const entry: IAutoMovieScheduleEntry | undefined =
    placed === undefined
      ? undefined
      : (entries ?? self.schedule?.entries)?.find(
          (e: IAutoMovieScheduleEntry): boolean => e.index === placed.entry,
        );
  let events: readonly IAutoMovieScheduleCue[] = track ?? [];
  let lost: IAutoMovieScheduleCue | undefined;
  let stopped: number = 0;
  if (placed !== undefined) {
    const start: number = placed.entryTime;
    const end: number =
      entry === undefined
        ? placed.end
        : (self.clipped[entry.index] ?? entry.end);
    if (at.event === undefined) {
      const contact: number | undefined = entry?.contact;
      return (
        (contact !== undefined && contact >= start && contact <= end
          ? contact
          : start) + (at.offset ?? 0)
      );
    }
    events = [
      { name: "start", time: start },
      ...readPlayedHumanActionEvents(placed, end, entry?.events),
      { name: "end", time: end },
    ];
    stopped = end;
    lost = findAbandonedHumanActionEvent(
      placed,
      end,
      at.event,
      at.index ?? 0,
      entry?.events,
    );
  }
  const found: IAutoMovieScheduleCue | undefined = events.filter(
    (e: IAutoMovieScheduleCue): boolean => e.name === at.event,
  )[at.index ?? 0];
  if (found === undefined) {
    warnHumanRefusal(
      new AutoMovieMotionHumanRefusal({
        kind: "parameter",
        axis: "event",
        value:
          at.index === undefined ? at.event : `${at.event} (index ${at.index})`,
        feasible: {
          kind: "alternatives",
          values: events
            .map((e: IAutoMovieScheduleCue): string => e.name)
            .filter(
              (name: string, i: number, all: readonly string[]): boolean =>
                all.indexOf(name) === i,
            ),
        },
        // A planned event the realized action never reaches is abandoned,
        // not misspelled: say when the action stopped before it.
        reason:
          lost === undefined
            ? `${at.of} has no such instant`
            : describeUnplayedHumanActionEvent(at.of, lost, stopped),
        fix:
          lost === undefined
            ? "name one of its events, or a lower index of a repeated one"
            : UNPLAYED_HUMAN_ACTION_EVENT_FIX,
      }),
    );
    const fallbackTime: number =
      placed !== undefined
        ? (placed.entryTime + stopped) * 0.5
        : (events[0]?.time ?? 0);
    return Math.max(0, fallbackTime + (at.offset ?? 0));
  }
  return found.time + (at.offset ?? 0);
}
