import type {
  IAutoMovieComposition,
  IAutoMovieError,
  IAutoMovieIntent,
  IAutoMovieResult,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleEntry,
  IAutoMovieScheduleError,
  IAutoMovieScheduleLaws,
  IAutoMovieScheduleWalk,
} from "@automovie/interface";

import type { ISchedulePlacementWalk } from "../internal/schedule-placement/ISchedulePlacementWalk";
import { refuseSchedulePlacement } from "../internal/schedule-placement/refuseSchedulePlacement";

/**
 * The state of one walk of a composition and the readings
 * of it every placement shares: the instants an anchor or a cue track offers,
 * the names placed so far, the instant an event names and the intent a part
 * begins with.
 */
export namespace AutoMovieEngineScheduleWalk {
  /**
   * A walk with nothing placed.
   *
   * @param laws The production's laws.
   * @returns The walk.
   */
  export function create(
    laws: IAutoMovieScheduleLaws,
  ): IAutoMovieScheduleWalk.IWalk {
    return {
      laws,
      entries: [],
      interrupted: [],
      anchored: [],
    };
  }

  /**
   * Read the played instants of an anchored action or the instants of a cue
   * track. An action includes events within its placed start and end, including
   * an event exactly at the cut. Supply a start or end instant when the action
   * has no played event by that name.
   *
   * @param walk The walk.
   * @param of The anchor or track.
   * @returns Film seconds in declaration order, or undefined when neither an
   *   anchor nor a cue track has that name.
   */
  export function instants(
    walk: ISchedulePlacementWalk,
    of: string,
  ): IAutoMovieResult<readonly IAutoMovieScheduleCue[] | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> {
    const anchor: ReturnType<typeof readAnchor> = readAnchor(walk, of);
    return anchor.success ? { success: true, value: anchor.value?.events } : anchor;
  }

  /**
   * Read the instants and default alignment time of a cue source.
   *
   * An anchored action uses its realized end, including the event at a cut.
   * A contact after that end falls back to the action's start. A cue track
   * supplies its named events and requires an explicit name for alignment.
   *
   * @param walk The current placement walk.
   * @param of The anchor or cue track id.
   * @returns The cue source, or undefined if it has no placed source.
   */
  export function readAnchor(
    walk: ISchedulePlacementWalk,
    of: string,
  ): IAutoMovieResult<IAutoMovieScheduleWalk.IAnchorReading | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> {
    const entry: IAutoMovieScheduleEntry | undefined = anchored(walk, of);
    if (entry === undefined) {
      const declared: readonly IAutoMovieScheduleCue[] | undefined = track(walk, of);
      if (declared !== undefined) return { success: true, value: { events: declared } };
      const computed: IAutoMovieResult<readonly IAutoMovieScheduleCue[] | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> =
        walk.read("instants", () => walk.laws.instants?.(of, walk.entries));
      if (!computed.success) return computed;
      return {
        success: true,
        value: computed.value === undefined ? undefined : { events: computed.value },
      };
    }
    const realized: IAutoMovieResult<number | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> =
      walk.read("realizedEnd", () => walk.laws.realizedEnd?.(entry));
    if (!realized.success) return realized;
    const end: number = realized.value ?? entry.end;
    const events: readonly IAutoMovieScheduleCue[] = (entry.events ?? []).filter(
      (event: IAutoMovieScheduleCue): boolean =>
        event.time >= entry.start && event.time <= end,
    );
    function named(name: string): boolean {
      return events.some(
        (e: IAutoMovieScheduleCue): boolean => e.name === name,
      );
    }
    const { contact, start }: IAutoMovieScheduleEntry = entry;
    return {
      success: true,
      value: {
        time: contact !== undefined && contact >= start && contact <= end
          ? contact
          : start,
        events: [
          ...(named("start") ? [] : [{ name: "start", time: entry.start }]),
          ...events,
          ...(named("end") ? [] : [{ name: "end", time: end }]),
        ],
      },
    };
  }

  /**
   * Every name a later part may align to.
   *
   * @param walk The walk.
   * @returns The anchors and the tracks.
   */
  export function placed(walk: IAutoMovieScheduleWalk.IWalk): string[] {
    return [
      ...walk.anchored.map(
        (entry: IAutoMovieScheduleEntry): string => entry.intent.anchor!,
      ),
      ...Object.keys(walk.laws.cues ?? {}),
    ];
  }

  /**
   * The placed entry whose intent declares an anchor.
   *
   * @param walk The walk.
   * @param anchor The anchor.
   * @returns The entry, or undefined while none is placed.
   */
  export function anchored(
    walk: IAutoMovieScheduleWalk.IWalk,
    anchor: string,
  ): IAutoMovieScheduleEntry | undefined {
    return walk.anchored.find(
      (entry: IAutoMovieScheduleEntry): boolean =>
        entry.intent.anchor === anchor,
    );
  }

  /**
   * The cues of a track the laws declare.
   *
   * @param walk The walk.
   * @param of The track.
   * @returns Its cues, or undefined when the laws declare no such track.
   */
  export function track(
    walk: IAutoMovieScheduleWalk.IWalk,
    of: string,
  ): readonly IAutoMovieScheduleCue[] | undefined {
    const { cues } = walk.laws;
    return cues !== undefined && Object.hasOwn(cues, of) ? cues[of] : undefined;
  }

  /**
   * The instant an event names, the `index`-th of that name.
   *
   * @param of The anchor or track the events belong to.
   * @param events Its instants.
   * @param name The event.
   * @param index The occurrence, from 0.
   * @param by The intent that asks, for the error.
   * @returns Film seconds.
   */
  export function instant(
    walk: ISchedulePlacementWalk,
    of: string,
    events: readonly IAutoMovieScheduleCue[],
    name: string,
    index: number,
    by: IAutoMovieIntent | undefined,
  ): IAutoMovieResult<number, IAutoMovieScheduleError, null> {
    const same: IAutoMovieScheduleCue[] = events.filter(
      (e: IAutoMovieScheduleCue): boolean => e.name === name,
    );
    const names: string[] = events
      .map((e: IAutoMovieScheduleCue): string => e.name)
      .filter((event, at, list): boolean => list.indexOf(event) === at);
    if (same.length === 0)
      return refuseSchedulePlacement(
        walk.site!(),
        `${of} has no event ${name}; its events are ${names.join(", ") || "none"}`,
        {
          kind: "event",
          subject: by?.subject,
          capability: by?.capability,
          of,
          value: name,
          alternatives: names,
        },
      );
    const found: IAutoMovieScheduleCue | undefined = same[index];
    if (found === undefined)
      return refuseSchedulePlacement(
        walk.site!(),
        `${of} has ${same.length} ${name} events, so index ${index} names none (the first is 0)`,
        {
          kind: "index",
          subject: by?.subject,
          capability: by?.capability,
          of,
          value: index,
          alternatives: same.map(
            (_: IAutoMovieScheduleCue, i: number): string => String(i),
          ),
        },
      );
    return { success: true, value: found.time };
  }

  /**
   * The intent a part begins with.
   *
   * @param node The part.
   * @returns The first intent of a sequence or group, an intent itself, or
   *   undefined for an `at` or an empty group.
   */
  export function leading(
    node: IAutoMovieComposition,
  ): IAutoMovieIntent | undefined {
    return node.type === "intent"
      ? node.intent
      : node.type === "at" || node.parts[0] === undefined
        ? undefined
        : leading(node.parts[0]);
  }
}
