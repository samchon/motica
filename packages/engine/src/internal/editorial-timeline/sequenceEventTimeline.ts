import {
  IAutoMovieSequenceEntry,
  IAutoMovieShot,
  type IAutoMoviePlaybackEntry,
  type IAutoMoviePlaybackEvent,
  type IAutoMoviePreparePlaybackTimeline,
  type IAutoMovieSequence,
} from "@automovie/interface";

import { AutoMovieEnginePlayback } from "../../film/AutoMovieEnginePlayback";
import { exactPlaybackHardCut } from "../film-shared/exactPlaybackHardCut";
import { prepareFirstAtOrAfter } from "../keyframes/keyframeSearch";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { TIME_EPSILON } from "./TIME_EPSILON";
import { placed } from "./placed";

export function sequenceEventTimeline(
  sequence: IAutoMovieSequence,
  shots: readonly IAutoMovieShot[],
  prepared?: IAutoMoviePreparePlaybackTimeline.IResult,
): IAutoMoviePlaybackEvent[] {
  const { timeline, shotById }: IAutoMoviePreparePlaybackTimeline.IResult =
    prepared ?? AutoMovieEnginePlayback.preparePlaybackTimeline(sequence, shots);
  const entriesByShot: Map<string, IAutoMoviePlaybackEntry[]> = new Map();
  let orderedStarts: boolean = true;
  let previousStart: number = -Infinity;
  for (const entry of timeline.entries) {
    orderedStarts &&= entry.start >= previousStart;
    previousStart = entry.start;
    const list: IAutoMoviePlaybackEntry[] = entriesByShot.get(entry.shot) ?? [];
    list.push(entry);
    entriesByShot.set(entry.shot, list);
  }

  const events: IAutoMoviePlaybackEvent[] = [];
  for (const entry of timeline.entries) {
    const shot: IAutoMovieShot = shotById.get(entry.shot)!.shot;
    const from: number = entry.offset;
    const exact: boolean = precise(entry);
    const previous: IAutoMoviePlaybackEntry | undefined =
      timeline.entries[entry.entry - 1];
    const next: IAutoMoviePlaybackEntry | undefined =
      timeline.entries[entry.entry + 1];
    const exactCutIn: boolean =
      previous !== undefined && preciseHardCut(previous, entry);
    const preciseNext: IAutoMoviePlaybackEntry | undefined =
      next !== undefined && preciseHardCut(entry, next) ? next : undefined;
    const sourceEndpoint: number = sourceEnd(entry, shot.duration);
    const outgoingSeam: number | undefined =
      preciseNext === undefined
        ? undefined
        : exactPlaybackHardCut(sequence, entry, preciseNext, sourceEndpoint);
    const to: number = outgoingSeam ?? sourceEndpoint;
    const fromEpsilon: number = exact || exactCutIn ? 0 : TIME_EPSILON;
    const exactEnd: boolean = exact || preciseNext !== undefined;
    const toEpsilon: number = exactEnd ? 0 : TIME_EPSILON;
    const globalEnd: number = entry.start + entry.played;
    const atShotEnd: boolean =
      outgoingSeam === undefined && Math.abs(to - shot.duration) <= toEpsilon;
    // An event exactly on this entry's trim end belongs to the entry that
    // starts there only when that entry also starts at this entry's global
    // end, sharing the on-screen instant; otherwise this entry keeps it.
    let firstCandidate: number | undefined;
    function ownedElsewhere(time: number): boolean {
      const plays: readonly IAutoMoviePlaybackEntry[] =
        entriesByShot.get(entry.shot)!;
      function owns(other: IAutoMoviePlaybackEntry): boolean {
        if (other.entry === entry.entry) return false;
        return exactEnd || precise(other)
          ? other.offset === time && other.start === globalEnd
          : Math.abs(other.offset - time) <= toEpsilon &&
              Math.abs(other.start - globalEnd) <= TIME_EPSILON;
      }
      if (plays.length === 1) return false;
      if (!orderedStarts) return plays.some(owns);

      // Compare the rounded differences directly, as the tolerance test does.
      // Adding the tolerance to the end would round on a different clock.
      firstCandidate ??= prepareFirstAtOrAfter(
        plays.length,
        (index: number): number => plays[index]!.start - globalEnd,
      )(-toEpsilon);
      for (let index: number = firstCandidate; index < plays.length; ++index) {
        const other: IAutoMoviePlaybackEntry = plays[index]!;
        if (other.start - globalEnd > toEpsilon) break;
        if (owns(other)) return true;
      }
      return false;
    }
    for (const event of shot.events ?? []) {
      if (event.time < from - fromEpsilon) continue;
      if (exactEnd && event.time === from) {
        events.push(placed(event, entry, entry.start));
        continue;
      }
      if (
        atShotEnd
          ? event.time > to + toEpsilon
          : Math.abs(event.time - to) <= toEpsilon
            ? outgoingSeam !== undefined || ownedElsewhere(event.time)
            : event.time >= to - toEpsilon
      )
        continue;
      const globalTime: number =
        exactEnd && event.time === to
          ? globalEnd
          : entry.start + (event.time - from) / (entry.playbackRate ?? 1);
      events.push(
        placed(
          event,
          entry,
          exactEnd ? Math.min(globalTime, globalEnd) : globalTime,
        ),
      );
    }
  }
  return events.sort(
    (a: IAutoMoviePlaybackEvent, b: IAutoMoviePlaybackEvent): number =>
      a.globalTime - b.globalTime ||
      a.entry - b.entry ||
      compareCodeUnits(a.id, b.id),
  );

  /*
   * Rates and symbolic anchors introduced strict source membership.
   */
  function precise(entry: IAutoMoviePlaybackEntry): boolean {
    return (
      entry.playbackRate !== undefined ||
      sequence.shots[entry.entry]!.exactSourceEnd !== undefined
    );
  }

  /*
   * A symbolic end or the end represented by the ordinary numeric span.
   */
  function sourceEnd(entry: IAutoMoviePlaybackEntry, duration: number): number {
    const source: IAutoMovieSequenceEntry = sequence.shots[entry.entry]!;
    return (
      source.exactSourceEnd ??
      entry.offset + (source.trim?.duration ?? duration)
    );
  }

  /*
   * A precise play makes both adjoining edges of a same-shot hard cut exact.
   */
  function preciseHardCut(
    outgoing: IAutoMoviePlaybackEntry,
    incoming: IAutoMoviePlaybackEntry,
  ): boolean {
    return (
      outgoing.shot === incoming.shot &&
      sequence.shots[incoming.entry]!.transition === null &&
      (precise(outgoing) || precise(incoming))
    );
  }
}
