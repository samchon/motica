import type {
  IAutoMovieComposition,
  IAutoMovieCompositionAt,
  IAutoMovieError,
  IAutoMovieIntent,
  IAutoMovieIntentTiming,
  IAutoMovieMotionEvent,
  IAutoMovieResult,
  IAutoMovieScheduleContext,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleCut,
  IAutoMovieScheduleEntry,
  IAutoMovieScheduleError,
  IAutoMovieScheduleLaws,
  IAutoMovieScheduleWalk,
} from "@automovie/interface";

import type { ISchedulePlacementWalk } from "../internal/schedule-placement/ISchedulePlacementWalk";
import { refuseSchedulePlacement } from "../internal/schedule-placement/refuseSchedulePlacement";
import { ScheduleCutPreparation } from "./AutoMovieEngineScheduleCut";
import { AutoMovieEngineScheduleWalk } from "./AutoMovieEngineScheduleWalk";

/**
 * The two placements of a composition's leaves and joints that the walk does
 * not do itself: an intent placed on the film clock, and a part placed at an
 * anchor's instant.
 */
export namespace AutoMovieEngineSchedulePlace {
  /**
   * Prepare to place one intent: its timing, its cut, its entry with the outcome and the
   * state the laws read of it, and its anchor. The entry's contact is the
   * timing's contact event placed as every event is, `start + event.time`,
   * kept when the event occurs at or before the cut.
   *
   * @param walk The walk.
   * @param intent The intent.
   * @param reserveIndex The index allocator shared by a reentrant walk.
   * @returns The placement at where it starts, film seconds: where it ends, film
   *   seconds. It writes what it places on the walk.
   */
  export function prepareIntent(
    walk: ISchedulePlacementWalk,
    intent: IAutoMovieIntent,
    reserveIndex: () => number,
  ): (start: number) => IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null> {
    const who: Pick<IAutoMovieScheduleError, "subject" | "capability"> =
      {
        subject: intent.subject,
        capability: intent.capability,
      };
    const cutOf: ReturnType<typeof ScheduleCutPreparation.prepareOf> =
      ScheduleCutPreparation.prepareOf(walk, intent);
    function checkAvailableAnchor(): IAutoMovieResult.IFailure<null, IAutoMovieScheduleError> | undefined {
      if (
        intent.anchor === undefined ||
        (AutoMovieEngineScheduleWalk.anchored(walk, intent.anchor) === undefined &&
          AutoMovieEngineScheduleWalk.track(walk, intent.anchor) === undefined)
      )
        return;
      return refuseSchedulePlacement(
        walk.site!(),
        `Duplicate composition anchor ${intent.anchor}`,
        {
          ...who,
          kind: "duplicate",
          of: intent.anchor,
          value: intent.anchor,
          alternatives: AutoMovieEngineScheduleWalk.placed(walk),
        },
      );
    }
    return (start: number): IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null> => {
      const occupied: ReturnType<typeof checkAvailableAnchor> = checkAvailableAnchor();
      if (occupied !== undefined) return occupied;
      let checked: ReturnType<typeof cutOf> | undefined;
      let reserved: number | undefined;
      function reserveEntry(): number {
        return (reserved ??= reserveIndex());
      }
      const context: IAutoMovieScheduleContext = {
        reserveEntry,
        start,
        entries: walk.entries,
        ...(intent.until === undefined || intent.until.type === "proximity"
          ? {}
          : {
              checkCut: (
                timing: IAutoMovieIntentTiming,
              ): IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null> => {
                checked = cutOf(timing, start, context);
                return checked.success
                  ? { success: true, value: checked.value?.time ?? timing.duration }
                  : checked;
              },
            }),
        ...(walk.demand === undefined ? {} : { demand: walk.demand }),
        ...(walk.horizon === undefined ? {} : { horizon: walk.horizon }),
        ...(walk.meeting === undefined ? {} : { meeting: walk.meeting }),
        ...(walk.demandAnchor === undefined
          ? {}
          : { demandAnchor: walk.demandAnchor }),
      };
      const timed: IAutoMovieResult<
        ReturnType<IAutoMovieScheduleLaws["timing"]>,
        IAutoMovieError.Mapper["schedule" | "motion"],
        null
      > = walk.read("timing", () => walk.laws.timing(intent, context));
      if (!timed.success) return timed;
      const prepared: ReturnType<IAutoMovieScheduleLaws["timing"]> = timed.value;
      if (prepared.warnings !== undefined) walk.warnings.push(...prepared.warnings);
      if (!prepared.success && prepared.errors.length !== 0) {
        walk.errors.push(...prepared.errors);
        if (prepared.value === null || prepared.value.duration < 0)
          return { success: true, value: start };
        const end: number = start + prepared.value.duration;
        walk.previewEnd = Math.max(walk.previewEnd, end);
        return { success: true, value: end };
      }
      if (prepared.value === null) return { success: true, value: start };
      const checkedCut: ReturnType<typeof cutOf> | undefined = checked;
      if (checkedCut?.success === false) return checkedCut;
      const timing: IAutoMovieIntentTiming = prepared.value;
      if (timing.duration < 0)
        return refuseSchedulePlacement(
          walk.site!(),
          `Invalid duration of ${intent.subject}.${intent.capability}`,
          { ...who, kind: "timing", value: timing.duration },
        );
      // The contact is one of the timing's events, placed where that event is.
      const contact: IAutoMovieMotionEvent | undefined =
        timing.contact === undefined
          ? undefined
          : timing.events?.find(
              (e: IAutoMovieMotionEvent): boolean => e.name === timing.contact,
            );
      if (timing.contact !== undefined && contact === undefined)
        return refuseSchedulePlacement(
          walk.site!(),
          `The contact ${timing.contact} of ${intent.subject}.${intent.capability} is none of its events`,
          { ...who, kind: "timing", value: timing.contact },
        );
      // A cut ends the entry early at a share or a named event; a contact
      // after the cut never happens. Both use action-local seconds, so a cut
      // at the contact's own event keeps it.
      const cutResult: ReturnType<typeof cutOf> = checkedCut ?? cutOf(timing, start, context);
      if (!cutResult.success) return cutResult;
      const cut: IAutoMovieScheduleCut.ICut | undefined = cutResult.value;
      const length: number = cut?.time ?? timing.duration;
      // Timing may place dependencies before this draft. Reserve the draft's
      // index before outcome and state, which can place dependencies too.
      const draft: IAutoMovieScheduleEntry = {
        index: reserveEntry(),
        subject: intent.subject,
        intent,
        start,
        ...(contact === undefined || (cut !== undefined && contact.time > cut.time)
          ? {}
          : { contact: start + contact.time }),
        end: start + length,
        ...(cut === undefined ? {} : { cut }),
        ...(timing.events === undefined
          ? {}
          : {
              events: timing.events.map(
                (e: IAutoMovieMotionEvent): IAutoMovieScheduleCue => ({
                  name: e.name,
                  time: start + e.time,
                }),
              ),
            }),
      };
      const outcome: IAutoMovieResult<string | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> =
        walk.read("outcome", () => walk.laws.outcome?.(draft, context));
      if (!outcome.success) return outcome;
      const state: IAutoMovieResult<unknown, IAutoMovieError.Mapper["schedule" | "motion"], null> =
        walk.read("state", () => walk.laws.state?.(draft, context));
      if (!state.success) return state;
      const taken: ReturnType<typeof checkAvailableAnchor> = checkAvailableAnchor();
      if (taken !== undefined) return taken;
      walk.entries.push({
        ...draft,
        ...(outcome.value === undefined ? {} : { outcome: outcome.value }),
        ...(state.value === undefined ? {} : { state: state.value }),
      });
      walk.last = draft.index;
      if (intent.anchor !== undefined) walk.anchored.push(draft);
      return { success: true, value: draft.end };
    };
  }

  /**
   * Prepare to place a part at an anchor's instant plus an offset, or, when it
   * names an `align`, at the start the laws say makes its instant fall there.
   *
   * An anchored action offers events through its realized closing second.
   * Without an event name, placement uses its contact if it still plays
   * and its start otherwise.
   *
   * @param walk The walk.
   * @param node The `at` node.
   * @param place The walk's placement of a node, for the part.
   * @returns The placement at the cursor, film seconds: where the sequence goes on (`resume`): the part's end when it cuts
   *   its own subject's action that set the cursor, else the later of the
   *   cursor and the part's end, film seconds.
   */
  export function prepareAt(
    walk: ISchedulePlacementWalk,
    node: IAutoMovieCompositionAt,
    place: (part: IAutoMovieComposition) => (start: number) => IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null>,
  ): (start: number) => IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null> {
    const first: IAutoMovieIntent | undefined =
      AutoMovieEngineScheduleWalk.leading(node.part);
    const placePart: ReturnType<typeof place> = place(node.part);
    const resume: IResume = prepareResume(walk, first);
    return (start: number): IAutoMovieResult<number, IAutoMovieError.Mapper["schedule" | "motion"], null> => {
      if (node.event === undefined && node.index !== undefined)
        return refuseSchedulePlacement(
          walk.site!(),
          `The part aligned to ${node.anchor} names occurrence ${node.index} of no event; name the event the index counts`,
          {
            kind: "index",
            subject: first?.subject,
            capability: first?.capability,
            of: node.anchor,
            value: node.index,
          },
        );
      if (
        node.event === undefined &&
        AutoMovieEngineScheduleWalk.anchored(walk, node.anchor) === undefined &&
        walk.demandAnchor !== undefined
      ) {
        const placement: ReturnType<NonNullable<IAutoMovieScheduleContext["demandAnchor"]>> =
          walk.demandAnchor(node.anchor);
        if (!placement.success) return placement;
      }
      const reading: ReturnType<typeof AutoMovieEngineScheduleWalk.readAnchor> =
        AutoMovieEngineScheduleWalk.readAnchor(walk, node.anchor);
      if (!reading.success) return reading;
      const source: IAutoMovieScheduleWalk.IAnchorReading | undefined = reading.value;
      const events: readonly IAutoMovieScheduleCue[] | undefined = source?.events;
      let anchor: number | undefined = source?.time;
      if (node.event !== undefined && events !== undefined) {
        const instant: ReturnType<typeof AutoMovieEngineScheduleWalk.instant> =
          AutoMovieEngineScheduleWalk.instant(walk, node.anchor, events, node.event, node.index ?? 0, first);
        if (!instant.success) return instant;
        anchor = instant.value;
      }
      if (anchor === undefined)
        return refuseSchedulePlacement(
          walk.site!(),
          events === undefined
            ? `Composition anchor ${node.anchor} is not placed earlier`
            : `Composition anchor ${node.anchor} is a cue track, so the part aligned to it must name one of its events`,
          events === undefined
            ? {
                kind: "anchor",
                subject: first?.subject,
                capability: first?.capability,
                of: node.anchor,
                value: node.anchor,
                alternatives: AutoMovieEngineScheduleWalk.placed(walk),
              }
            : {
                kind: "event",
                subject: first?.subject,
                capability: first?.capability,
                of: node.anchor,
                value: "",
                alternatives: events
                  .map((e: IAutoMovieScheduleCue): string => e.name)
                  .filter((event, at, list): boolean => list.indexOf(event) === at),
              },
        );
      const target: number = anchor + node.offset;
      const before: number = walk.entries.length;
      if (node.align === undefined)
        return placeAndResume(target);

      // The part's own instant falls on the target: the laws say when it must
      // start for that, since only they know how long it takes to get there.
      if (first === undefined)
        return refuseSchedulePlacement(
          walk.site!(),
          `The part aligned to ${node.anchor} by its ${node.align} begins with no intent`,
          { kind: "law", of: node.anchor, value: node.align },
        );
      const align: typeof walk.laws.align = walk.laws.align;
      const instant: string = node.align;
      if (align === undefined)
        return refuseSchedulePlacement(
          walk.site!(),
          `${first.subject}.${first.capability} aligns its ${node.align}, which these laws cannot resolve`,
          {
            kind: "law",
            subject: first.subject,
            capability: first.capability,
            of: node.anchor,
            value: "align",
          },
        );
      const aligned: IAutoMovieResult<number | undefined, IAutoMovieError.Mapper["schedule" | "motion"], null> =
        walk.read("align", () => align.call(walk.laws, first, instant, target, {
          start: target,
          entries: walk.entries,
          anchor: {
            of: node.anchor,
            offset: node.offset,
            ...(node.event === undefined ? {} : { event: node.event }),
            ...(node.index === undefined ? {} : { index: node.index }),
            instants: events ?? [],
          },
        }));
      if (!aligned.success) return aligned;
      return aligned.value === undefined
        ? { success: true, value: start }
        : placeAndResume(aligned.value);

      function placeAndResume(at: number): ReturnType<typeof placePart> {
        const placed: ReturnType<typeof placePart> = placePart(at);
        return placed.success
          ? { success: true, value: resume(start, before, placed.value) }
          : placed;
      }
    };
  }

  /*
   * Where a sequence goes on from the cursor, how many entries were placed
   * before the part, and the part's end, film seconds.
   */
  type IResume = (start: number, before: number, end: number) => number;

  /*
   * Prepare where a sequence goes on after a part placed at an instant: from the later
   * of the cursor and the part's end, unless the part starts inside the action
   * of its own subject that set the cursor. That action is cut where the part
   * starts (the laws' cancel tables say whether it may be), so what follows
   * starts from the part's end, not from the cut action's uncut one.
   * @param walk The walk.
   * @param first The part's leading intent.
   * @returns The reader of where the sequence goes on, film seconds.
   */
  function prepareResume(
    walk: IAutoMovieScheduleWalk.IWalk,
    first: IAutoMovieIntent | undefined,
  ): IResume {
    return (start: number, before: number, end: number): number => {
      // A law's demand may place another part's entries among the part's own
      // (`IAutoMovieScheduleContext.demand`), so the part is found by its intent.
      const placed: IAutoMovieScheduleEntry | undefined = walk.entries.find(
        (e: IAutoMovieScheduleEntry, i: number): boolean =>
          i >= before && e.intent === first,
      );
      const cut: boolean =
        first !== undefined &&
        placed !== undefined &&
        walk.entries
          .slice(0, before)
          .some(
            (e: IAutoMovieScheduleEntry): boolean =>
              e.subject === first.subject &&
              e.end === start &&
              e.start <= placed.start &&
              placed.start < e.end,
          );
      return cut ? end : Math.max(start, end);
    };
  }
}
