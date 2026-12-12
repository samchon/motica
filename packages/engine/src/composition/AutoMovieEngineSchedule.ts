import type {
  IAutoMovieCheckLegality,
  IAutoMovieComposition,
  IAutoMovieConstraintError,
  IAutoMovieError,
  IAutoMovieEvaluateSchedule,
  IAutoMovieIntent,
  IAutoMovieMeasureSchedule,
  IAutoMovieResult,
  IAutoMovieSchedule,
  IAutoMovieScheduleCallbackError,
  IAutoMovieScheduleContext,
  IAutoMovieScheduleEntry,
  IAutoMovieScheduleLaws,
  IAutoMovieScheduleSite,
} from "@automovie/interface";

import type { ISchedulePlacementWalk } from "../internal/schedule-placement/ISchedulePlacementWalk";
import { AutoMovieEngineSchedulePlace } from "./AutoMovieEngineSchedulePlace";
import { AutoMovieEngineScheduleWalk } from "./AutoMovieEngineScheduleWalk";

/** Public operations for Auto Movie Engine Schedule. */
export namespace AutoMovieEngineSchedule {
  /**
   * Prepare the first grid instant after a read one that a measured margin does not
   * certify, by conservative advancement (Mirtich 1996, Impulse-based Dynamic
   * Simulation of Rigid Body Systems, ch. 3): a check reads a margin `d` at an
   * instant, how far its value may still move before it can violate, and a
   * bound on how far the value can move from that instant to a later one; every
   * later instant the bound keeps below `d` cannot violate and is not read.
   *
   * The grid is a scan's own sequence of instants, by index. `travel(at, j)`
   * bounds how far the checked value can move between the instant read, `at`,
   * and instant `j`: a quantity in the margin's unit, not negative, that does
   * not decrease as `j` grows (a bound summed over the grid's steps, or a rate
   * bound times the elapsed time), or undefined where no bound is certified,
   * which then holds for every later `j` too. Instant `j` is certified when its
   * travel is strictly below the margin. The search gallops (one step, two,
   * four, ...) until an instant is not certified or the grid ends, then halves
   * the last gallop to the first such instant, so the bound is asked a number
   * of times logarithmic in the stretch certified. The instant returned is the
   * one a scan that read every instant would reach first with an uncertified
   * margin, so a scan that reads only the returned instants finds the same
   * first violation as a scan of every instant.
   *
   * @param end The index of the grid's last instant, at least `at`.
   * @param travel The bound on the value's movement from `at` to a later index,
   *   or undefined where none is certified.
   * @returns The reader of the index of the instant read, `at`, and how far the
   *   checked value may move from its reading there before it can violate, in
   *   the unit `travel` gives, zero or negative certifying nothing: the least index in `(at, end]` that is not certified, or `end + 1`
   *   when every instant to the end is.
   */
  export function prepareAdvanceGrid(
    end: number,
    travel: (from: number, to: number) => number | undefined,
  ): (at: number, margin: number) => IAutoMovieResult<number, IAutoMovieConstraintError> {
    return (at: number, margin: number): IAutoMovieResult<number, IAutoMovieConstraintError> => {
      if (margin <= 0 || at >= end) return { success: true, value: at + 1 };
      function refused(moved: number): IAutoMovieResult.IFailure<number, IAutoMovieConstraintError> {
        return {
          success: false,
          value: at + 1,
          errors: [{
            domain: "constraint",
            kind: "range",
            severity: "error",
            path: "travel",
            value: moved,
            expected: "A nonnegative upper bound on motion between samples",
            reason: `A grid advancement's bound is negative, ${moved}`,
            fix: "Supply the accumulated travel of the sampled geometry.",
          }],
        };
      }

    // Gallop: `lo` is the last index known certified, `hi` the first known not.
      let lo: number = at;
      let hi: number = end + 1;
      for (let step: number = 1; ; step *= 2) {
        const j: number = Math.min(end, at + step);
        const moved: number | undefined = travel(at, j);
        if (moved !== undefined && moved < 0) return refused(moved);
        if (moved === undefined || !(moved < margin)) {
          hi = j;
          break;
        }
        lo = j;
        if (j === end) return { success: true, value: end + 1 };
      }

    // Halve the last gallop to the first index not certified.
      while (hi - lo > 1) {
        const mid: number = lo + Math.floor((hi - lo) / 2);
        const moved: number | undefined = travel(at, mid);
        if (moved !== undefined && moved < 0) return refused(moved);
        if (moved !== undefined && moved < margin) lo = mid;
        else hi = mid;
      }
      return { success: true, value: hi };
    };
  }

  /**
   * Check a schedule against a production's rules: each rule's predicate reads
   * one entry in the whole schedule and returns a violation text or null. The
   * engine applies every rule to every entry and reports, never repairs.
   *
   * @param schedule The resolved schedule.
   * @param rules The production's rules.
   * @returns Every violation, by entry then rule order.
   */
  export function checkLegality(
    schedule: IAutoMovieSchedule,
    rules: readonly IAutoMovieCheckLegality.IRule[],
  ): IAutoMovieCheckLegality.IViolation[] {
    const violations: IAutoMovieCheckLegality.IViolation[] = [];
    for (const entry of schedule.entries)
      for (const rule of rules) {
        const detail: string | null = rule.check(entry, schedule);
        if (detail !== null)
          violations.push({ rule: rule.id, entry: entry.index, detail });
      }
    return violations;
  }

  /**
   * Prepare the schedule at one time, pure and seekable: the entries active then
   * with their phase, and each subject's latest state snapshot from an entry
   * already ended. Reading any time in any order gives the same answer.
   *
   * @param schedule The resolved schedule.
   * @returns The reader of a film time, seconds: the active entries and the
   *   subjects' states.
   */
  export function prepareEvaluate(
    schedule: IAutoMovieSchedule,
  ): (t: number) => IAutoMovieEvaluateSchedule.IInstant {
    // Each entry with its subject's place among the subjects.
    const named: string[] = [];
    const entries: readonly ISubjectEntry[] = schedule.entries.map(
      (entry: IAutoMovieScheduleEntry): ISubjectEntry => {
        const known: number = named.indexOf(entry.subject);
        return {
          entry,
          subject: known < 0 ? named.push(entry.subject) - 1 : known,
        };
      },
    );
    return (t: number): IAutoMovieEvaluateSchedule.IInstant => {
      const active: IAutoMovieEvaluateSchedule.IActive[] = [];

      // Each subject's latest ended entry, by the subject's place, and the
      // places in the order their first entries ended.
      const latest: (IAutoMovieScheduleEntry | undefined)[] = [];
      const order: number[] = [];
      for (const { entry, subject } of entries) {
        if (entry.start <= t && t < entry.end)
          active.push({
            entry,
            local: t - entry.start,
            ratio: (t - entry.start) / (entry.end - entry.start),
          });
        if (entry.end <= t && entry.state !== undefined) {
          const previous: IAutoMovieScheduleEntry | undefined = latest[subject];
          if (previous === undefined) order.push(subject);
          if (
            previous === undefined ||
            entry.end > previous.end ||
            (entry.end === previous.end && entry.index > previous.index)
          )
            latest[subject] = entry;
        }
      }
      const states: Record<string, unknown> = {};
      for (const subject of order)
        states[named[subject]!] = latest[subject]!.state;
      return { time: t, active, states };
    };
  }

  /**
   * Measure a schedule's pacing against the production's own classification:
   * actions per minute, the share of actions that follow the same subject's
   * previous action within the combination gap, each subject's lateral share of
   * displacement and idle seconds over its presence, and the share of time a
   * camera entry moves with the cut cadence. Targets for these numbers stay in
   * the production's research; the engine only counts.
   *
   * @param schedule The resolved schedule.
   * @param classify The production's classification of entries.
   * @returns The measurements.
   */
  export function measure(
    schedule: IAutoMovieSchedule,
    classify: IAutoMovieMeasureSchedule.IClassify,
  ): IAutoMovieMeasureSchedule.IMeasure {
    const minutes: number = schedule.end / 60;
    const actions: IAutoMovieScheduleEntry[] = schedule.entries.filter(
      (e: IAutoMovieScheduleEntry): boolean => classify.action(e),
    );
    const gap: number = classify.combinationGap ?? 0.5;
    let combined: number = 0;
    for (const [at, action] of actions.entries()) {
      const previous: IAutoMovieScheduleEntry | undefined = actions
        .slice(0, at)
        .filter(
          (earlier: IAutoMovieScheduleEntry): boolean =>
            earlier.subject === action.subject,
        )
        .at(-1);
      if (previous !== undefined && action.start - previous.end <= gap)
        combined++;
    }

    // Per subject: displacement shares, and idle time over its presence.
    const subjects: Record<string, IAutoMovieMeasureSchedule.ISubject> = {};
    for (const subject of schedule.entries
      .map((e: IAutoMovieScheduleEntry): string => e.subject)
      .filter((name, at, list): boolean => list.indexOf(name) === at)) {
      const own: IAutoMovieScheduleEntry[] = schedule.entries.filter(
        (e: IAutoMovieScheduleEntry): boolean => e.subject === subject,
      );
      let lateral: number = 0;
      let linear: number = 0;
      for (const e of own) {
        const d: IAutoMovieMeasureSchedule.IDisplacement | undefined =
          classify.displacement?.(e);
        lateral += Math.abs(d?.lateral ?? 0);
        linear += Math.abs(d?.linear ?? 0);
      }
      const presence: IAutoMovieMeasureSchedule.IPresence = classify.presence?.(
        subject,
      ) ?? { start: 0, end: schedule.end };
      const busy: number = union(
        own
          .filter((e: IAutoMovieScheduleEntry): boolean => !classify.idle?.(e))
          .map((e: IAutoMovieScheduleEntry): IAutoMovieMeasureSchedule.IPresence => ({
            start: Math.max(e.start, presence.start),
            end: Math.min(e.end, presence.end),
          })),
      );
      subjects[subject] = {
        lateralShare: lateral + linear > 0 ? lateral / (lateral + linear) : 0,
        idleDuration: Math.max(0, presence.end - presence.start - busy),
      };
    }
    const moving: number = union(
      schedule.entries
        .filter(
          (e: IAutoMovieScheduleEntry): boolean =>
            classify.cameraMoves?.(e) === true,
        )
        .map((e: IAutoMovieScheduleEntry): IAutoMovieMeasureSchedule.IPresence => ({
          start: e.start,
          end: e.end,
        })),
    );
    const cuts: number = schedule.entries.filter(
      (e: IAutoMovieScheduleEntry): boolean => classify.cut?.(e) === true,
    ).length;
    return {
      actionsPerMinute: minutes > 0 ? actions.length / minutes : 0,
      combinationShare: actions.length > 0 ? combined / actions.length : 0,
      subjects,
      cameraMotionShare: schedule.end > 0 ? moving / schedule.end : 0,
      cutsPerMinute: minutes > 0 ? cuts / minutes : 0,
    };
  }

  /**
   * Place a composition on the film clock.
   *
   * The walk is depth first in declaration order. A sequence starts each part
   * at the previous part's end; a parallel group starts every part at its own
   * start and ends at the latest end. An alignment reads a placed event or cue
   * and applies the authored offset. A cut drops events past its realized end
   * and records the next sequence entry that interrupts it. Outcome and state
   * callbacks read entries already placed. Callers keep the referenced intents
   * and state records stable.
   *
   * A failed placement retains the authored site even through nested demands.
   * Its value keeps every completed placement, or is null when none played.
   */
  export function resolveResult(
    composition: IAutoMovieComposition,
    laws: IAutoMovieScheduleLaws,
  ): PlacementResult {
    return place(composition, laws);
  }

  /** A completed placement or the genuine schedule placed before an error. */
  export type PlacementResult = IAutoMovieResult<IAutoMovieSchedule, PlacementError, IAutoMovieSchedule | null>;

  /** A schedule's entry with its subject's place among the subjects. */
  interface ISubjectEntry {
    entry: IAutoMovieScheduleEntry;
    subject: number;
  }

  /** Findings from schedule placement and the motion it prepares. */
  export type PlacementError = IAutoMovieError.Mapper["schedule" | "motion"];

  function place(
    composition: IAutoMovieComposition,
    laws: IAutoMovieScheduleLaws,
  ): PlacementResult {
    let demandFailure: IAutoMovieResult.IFailure<null, PlacementError> | undefined;
    function read<ValueT>(
      axis: IAutoMovieScheduleCallbackError["axis"],
      law: () => ValueT,
    ): IAutoMovieResult<ValueT, PlacementError, null> {
      const outer: typeof demandFailure = demandFailure;
      demandFailure = undefined;
      try {
        const value: ValueT = law();
        return demandFailure ?? { success: true, value };
      } catch (error) {
        const site: IAutoMovieScheduleSite = walk.site!();
        return demandFailure ?? {
          success: false,
          value: null,
          errors: [{
            domain: "schedule",
            kind: "callback",
            severity: "error",
            path: `callbacks.${axis}`,
            axis,
            value: error,
            expected: "the production operation supplies a value for this placement",
            reason: error instanceof Error ? error.message : `The ${axis} callback threw at this placement.`,
            fix: "Repair this production callback for the authored placement.",
            location: { filmTime: site.start },
            site,
          }],
        };
      } finally {
        demandFailure = outer;
      }
    }
    function readDemand(
      resolve: () => IAutoMovieResult<IAutoMovieScheduleContext.Demand, PlacementError, null>,
    ): IAutoMovieResult<IAutoMovieScheduleContext.Demand, PlacementError, null> {
      if (demandFailure !== undefined) return demandFailure;
      const demand: ReturnType<typeof resolve> = resolve();
      if (!demand.success) demandFailure ??= demand;
      return demand;
    }
    let nextIndex: number = 0;
    const walk: IWalking = {
      ...AutoMovieEngineScheduleWalk.create(laws),
      read,
      slot: 0,
      site: undefined,
      errors: [],
      warnings: [],
      previewEnd: 0,
      reserveIndex: (): number => nextIndex++,
      waiting: [],
      placing: [],
      demanding: 0,
    };
    walk.meeting = (subject: string): number | undefined =>
      meeting(walk, subject);
    walk.horizon = (subject: string): number | undefined =>
      horizon(walk, subject);
    walk.demandAnchor = (anchor: string): ReturnType<typeof demandAnchor> =>
      readDemand(() => demandAnchor(walk, anchor));
    walk.demand = (subject: string, through?: number): ReturnType<typeof demand> =>
      readDemand(() => demand(walk, subject, through));
    const placed: IAutoMovieResult<number, PlacementError, null> = preparePlace(walk, composition)(0);
    const errors: readonly PlacementError[] = placed.success
      ? walk.errors
      : [...walk.errors, ...placed.errors];
    const warnings: readonly PlacementError[] = walk.warnings;
    const end: number = Math.max(placed.value ?? 0, walk.previewEnd);
    if (errors.length === 0)
      return {
        success: true,
        value: readSchedule(walk, end),
        ...(warnings.length === 0 ? {} : { warnings }),
      };
    return {
      success: false,
      value: end === 0 && walk.entries.length === 0 ? null : readSchedule(walk, end),
      errors,
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  /** Materialize only entries whose schedule callbacks finished. */
  function readSchedule(walk: IWalking, end: number): IAutoMovieSchedule {
    const sorted: IAutoMovieScheduleEntry[] = [...walk.entries].sort(
      (a: IAutoMovieScheduleEntry, b: IAutoMovieScheduleEntry): number =>
        a.start - b.start || a.index - b.index,
    );
    let latest: number = end;
    for (const entry of walk.entries)
      if (entry.end > latest) latest = entry.end;
    return {
      entries: sorted.map((e: IAutoMovieScheduleEntry) =>
        walk.interrupted[e.index] !== undefined
          ? { ...e, interruptedBy: walk.interrupted[e.index]! }
          : e,
      ),
      end: latest,
    };
  }

  /*
   * A walk with what its parallel groups have open, passed to every placement.
   *
   * A parallel group's parts are placed in declaration order. A law reading
   * a subject another part of its own group holds reads them as placed at
   * the group's start (`IAutoMovieScheduleContext.meeting`); a law reading a
   * subject whose actions a waiting part of another group holds places that
   * part first (`IAutoMovieScheduleContext.demand`): a topological order over
   * the reads, so a production need not declare the read subject's chain
   * before the reader's. A part already being placed when a demand asks for
   * it is a cycle of reads, and so is a part that names an anchor a part
   * being placed has not yet placed, past its leading actions that do not.
   */
  interface IWalking extends ISchedulePlacementWalk {
    slot: number;
    reserveIndex: () => number;

    /*
     * The parts not yet placed.
     */
    waiting: IAutoMovieSchedulePart[];

    /*
     * The parts being placed, outermost first.
     */
    placing: IAutoMovieSchedulePart[];

    /*
     * How many demands are being answered.
     */
    demanding: number;
  }

  /*
   * A sequence part is placed from where a demand's prefix left it
   * (`IAutoMovieScheduleProgress`), any other part whole.
   */
  function placePart(walk: IWalking, part: IAutoMovieSchedulePart): IAutoMovieResult<number, PlacementError, null> {
    part.status = "placing";
    walk.placing.push(part);
    try {
      if (part.node.type === "sequence") {
        const progress: IAutoMovieScheduleProgress =
          part.progress ?? fresh(part.start);
        part.progress = progress;
        const advance: ReturnType<IAdvance> = part.advance!(progress);
        if (!advance.success) return advance;
        part.end = progress.at;
      } else {
        const placed: IAutoMovieResult<number, PlacementError, null> = part.place!(part.start);
        if (!placed.success) return placed;
        part.end = placed.value;
      }
    } finally {
      walk.placing.pop();
    }
    part.status = "placed";
    walk.waiting.splice(walk.waiting.indexOf(part), 1);
    return { success: true, value: part.end };
  }

  /*
   * A sequence part waiting on an anchor a part being placed declares has
   * its leading actions that do not wait on it placed now, up to the first
   * that does: a person's actions before the one that answers the anchored
   * action are read as placed (a pick-up before the disarm that answers the
   * take), never as the entry they started from. Returns whether any action
   * was placed.
   */
  function placePrefix(
    walk: IWalking,
    part: IAutoMovieSchedulePart,
    readers: readonly IAutoMovieSchedulePart[],
    through: number = Infinity,
  ): IAutoMovieResult<boolean, PlacementError, null> {
    if (part.node.type !== "sequence") return { success: true, value: false };
    const progress: IAutoMovieScheduleProgress =
      part.progress ?? fresh(part.start);
    part.progress = progress;
    const first: number = progress.next;
    part.status = "placing";
    walk.placing.push(part);
    ++walk.demanding;
    try {
      const placed: ReturnType<IAdvance> = part.advance!(progress, (named: readonly string[]): boolean =>
        progress.at >= through || waits(walk, named, readers),
      );
      if (!placed.success) return placed;
    } finally {
      --walk.demanding;
      walk.placing.pop();
      part.status = "pending";
    }
    if (progress.next >= part.node.parts.length) {
      part.status = "placed";
      part.end = progress.at;
      walk.waiting.splice(walk.waiting.indexOf(part), 1);
    }
    return { success: true, value: progress.next > first };
  }

  /*
   * Whether a composition names an anchor a part being placed declares and
   * has not yet placed (in an `at`, a cut's `of` or its intents' parameters,
   * where a law names the action it answers): placing it now would read an
   * anchor not yet there.
   */
  function waits(
    walk: IWalking,
    named: readonly string[],
    readers: readonly IAutoMovieSchedulePart[],
  ): boolean {
    return readers.some((reader: IAutoMovieSchedulePart): boolean =>
      reader.anchors.some(
        (anchor: string): boolean =>
          AutoMovieEngineScheduleWalk.anchored(walk, anchor) === undefined &&
          named.includes(anchor),
      ),
    );
  }

  /*
   * Within one parallel group each actor reads the other as placed at the
   * group's start, for both roles alike: the innermost part being placed
   * whose group has another part holding the subject names that start.
   */
  function meeting(walk: IWalking, subject: string): number | undefined {
    for (let i: number = walk.placing.length - 1; i >= 0; --i) {
      const reader: IAutoMovieSchedulePart = walk.placing[i]!;
      if (
        reader.siblings.some(
          (part: IAutoMovieSchedulePart): boolean =>
            part !== reader && part.subjects.includes(subject),
        )
      )
        return reader.start;
    }
    return undefined;
  }

  /*
   * Up to the start of the part that holds a subject's next actions, the
   * subject holds the pose its placed actions end on; a part being placed
   * answers where no waiting one holds the subject (a cycle's partner).
   */
  function horizon(walk: IWalking, subject: string): number | undefined {
    const next: IAutoMovieSchedulePart | undefined =
      walk.waiting.find(
        (part: IAutoMovieSchedulePart): boolean =>
          part.status === "pending" && part.subjects.includes(subject),
      ) ??
      walk.waiting.find(
        (part: IAutoMovieSchedulePart): boolean =>
          part.status === "placing" && part.subjects.includes(subject),
      );
    return next?.progress?.at ?? next?.start;
  }

  /*
   * An anchor's own action is placed before the action that reads it.
   */
  function demandAnchor(
    walk: IWalking,
    anchor: string,
  ): IAutoMovieResult<IAutoMovieScheduleContext.Demand, PlacementError, null> {
    const next: IAutoMovieSchedulePart | undefined = walk.waiting.find(
      (part: IAutoMovieSchedulePart): boolean =>
        part.status === "pending" && part.anchors.includes(anchor),
    );
    if (next === undefined) return { success: true, value: "none" };
    ++walk.demanding;
    try {
      const placed: ReturnType<typeof placePart> = placePart(walk, next);
      return placed.success ? { success: true, value: "placed" } : placed;
    } finally {
      --walk.demanding;
    }
  }

  /*
   * A subject's waiting part is placed before the action that reads it.
   */
  function demand(
    walk: IWalking,
    subject: string,
    through?: number,
  ): IAutoMovieResult<IAutoMovieScheduleContext.Demand, PlacementError, null> {
    const next: IAutoMovieSchedulePart | undefined = walk.waiting.find(
      (part: IAutoMovieSchedulePart): boolean =>
        part.status === "pending" && part.subjects.includes(subject),
    );
    // A part that waits on an anchor a part being placed declares (`waits`)
    // has only its leading actions that do not wait placed (`placePrefix`);
    // past them the two read each other.
    if (next !== undefined) {
      const blocked: boolean = waits(walk, next.references, walk.placing);
      if (blocked || (through !== undefined && next.node.type === "sequence")) {
        const prefix: ReturnType<typeof placePrefix> =
          placePrefix(walk, next, blocked ? [...walk.placing] : [], through);
        return prefix.success
          ? { success: true, value: prefix.value ? "placed" : blocked ? "cycle" : "none" }
          : prefix;
      }
    }
    if (next !== undefined) {
      ++walk.demanding;
      try {
        const placed: ReturnType<typeof placePart> = placePart(walk, next);
        return placed.success ? { success: true, value: "placed" } : placed;
      } finally {
        --walk.demanding;
      }
    }
    const cycle: boolean = walk.demanding > 0 &&
      walk.waiting.some(
        (part: IAutoMovieSchedulePart): boolean =>
          part.status === "placing" && part.subjects.includes(subject),
      );
    return { success: true, value: cycle ? "cycle" : "none" };
  }

  /*
   * Prepare a sequence's parts, placed in order from its progress, each from the
   * previous one's end, until one the caller holds back (`until`). The entry
   * an intent's cut interrupts is the first one the next part places, found
   * by that part's leading intent: a demand may place another part's entries
   * among them.
   */
  function prepareAdvance(
    walk: IWalking,
    parts: readonly IAutoMovieComposition[],
  ): IAdvance {
    const links: readonly ISequenceLink[] = parts.map(
      (part: IAutoMovieComposition): ISequenceLink => ({
        part,
        place: preparePlace(walk, part),
        leading: AutoMovieEngineScheduleWalk.leading(part),
        references: references(part),
      }),
    );
    return (
      progress: IAutoMovieScheduleProgress,
      until?: (references: readonly string[]) => boolean,
    ): IAutoMovieResult<undefined, PlacementError, null> => {
      for (; progress.next < links.length; ++progress.next) {
        const { part, place, leading, references }: ISequenceLink =
          links[progress.next]!;
        if (until !== undefined && until(references)) break;
        const first: number = walk.entries.length;
        const placed: ReturnType<typeof place> = place(progress.at);
        if (!placed.success) return placed;
        progress.at = placed.value;
        const last: IAutoMovieScheduleEntry | undefined = walk.entries.at(-1);
        const own: IAutoMovieScheduleEntry | undefined = part.type === "intent"
          ? (walk.entries.length > first && last?.intent === leading ? last : undefined)
          : progress.cut === undefined
            ? undefined
            : walk.entries.find(
                (entry, i): boolean => i >= first && entry.intent === leading,
              );
        if (own === undefined && walk.entries.length === first) continue;
        if (progress.cut !== undefined && own !== undefined)
          walk.interrupted[progress.cut] = own.index;
        progress.cut =
          part.type === "intent" && own?.cut !== undefined ? own.index : undefined;
      }
      return { success: true, value: undefined };
    };
  }

  /*
   * A sequence's placing from its progress, until a part whose references the
   * caller holds back.
   */
  type IAdvance = (
    progress: IAutoMovieScheduleProgress,
    until?: (references: readonly string[]) => boolean,
  ) => IAutoMovieResult<undefined, PlacementError, null>;

  /*
   * One part of a sequence, its placement, the intent it begins with and the
   * names it may refer an anchor by.
   */
  interface ISequenceLink {
    part: IAutoMovieComposition;
    place: (start: number) => IAutoMovieResult<number, PlacementError, null>;
    leading: IAutoMovieIntent | undefined;
    references: readonly string[];
  }

  /*
   * Prepare a node's placement at its start, film seconds, which gives its end.
   */
  function preparePlace(
    walk: IWalking,
    node: IAutoMovieComposition,
  ): (start: number) => IAutoMovieResult<number, PlacementError, null> {
    if (node.type === "intent")
      return located(
        walk, node, walk.slot++,
        AutoMovieEngineSchedulePlace.prepareIntent(
          walk,
          node.intent,
          walk.reserveIndex,
        ),
      );
    if (node.type === "sequence") {
      const advance: IAdvance = prepareAdvance(walk, node.parts);
      return (start: number): IAutoMovieResult<number, PlacementError, null> => {
        const progress: IAutoMovieScheduleProgress = fresh(start);
        const result: ReturnType<IAdvance> = advance(progress);
        return result.success ? { success: true, value: progress.at } : result;
      };
    }
    if (node.type === "parallel") {
      const held: readonly IHeldPart[] = node.parts.map(
        (part: IAutoMovieComposition): IHeldPart => ({
          node: part,
          ...(part.type === "sequence"
            ? { advance: prepareAdvance(walk, part.parts) }
            : { place: preparePlace(walk, part) }),
          subjects: subjects(part),
          anchors: anchors(part),
          references: references(part),
        }),
      );
      return (start: number): IAutoMovieResult<number, PlacementError, null> => {
        const group: IAutoMovieSchedulePart[] = [];
        for (const part of held) {
          const record: IAutoMovieSchedulePart = {
            ...part,
            start,
            end: start,
            status: "pending",
            siblings: group,
          };
          group.push(record);
          walk.waiting.push(record);
        }
        let end: number = start;
        for (const part of group) {
          if (part.status !== "placed") {
            const placed: ReturnType<typeof placePart> = placePart(walk, part);
            if (!placed.success) return placed;
          }
          end = Math.max(end, part.end);
        }
        return { success: true, value: end };
      };
    }
    return located(
      walk,
      node,
      walk.slot,
      AutoMovieEngineSchedulePlace.prepareAt(
        walk,
        node,
        (part: IAutoMovieComposition): ReturnType<typeof preparePlace> =>
          preparePlace(walk, part),
      ),
    );
  }

  /** Attach the authored site while evaluating a placement. */
  function located(
    walk: IWalking,
    node: IAutoMovieComposition,
    slot: number,
    place: (start: number) => IAutoMovieResult<number, PlacementError, null>,
  ): (start: number) => IAutoMovieResult<number, PlacementError, null> {
    const ordinal: number | undefined = node.type === "at"
      ? (node.index ?? (node.event === undefined ? undefined : 0))
      : node.type === "intent" && node.intent.until?.type === "anchor-event"
        ? (node.intent.until.index ?? 0)
        : undefined;
    return (start: number): IAutoMovieResult<number, PlacementError, null> => {
      const outer: typeof walk.site = walk.site;
      walk.site = (): IAutoMovieScheduleSite => ({
        placement: node, slot, start, ...(ordinal === undefined ? {} : { ordinal }),
      });
      try {
        const result: ReturnType<typeof place> = place(start);
        if (result.success) return result;
        const finding: PlacementError | undefined = result.errors[0];
        if (finding === undefined || finding.domain !== "schedule" || finding.site.placement !== node ||
            finding.site.slot !== slot || finding.kind === "callback")
          return result;
        const skippable: boolean =
          (finding.kind === "duplicate" && node.type === "intent" &&
            !walk.entries.some((entry: IAutoMovieScheduleEntry): boolean => entry.intent === node.intent)) ||
          (node.type === "at" &&
            (finding.kind === "anchor" || finding.kind === "event" || finding.kind === "index"));
        const skip: typeof walk.laws.skipUnplaced = walk.laws.skipUnplaced;
        if (!skippable || skip === undefined) return result;
        const skipped: IAutoMovieResult<boolean, PlacementError, null> = walk.read(
          "skipUnplaced",
          () => skip.call(walk.laws, finding, finding.site),
        );
        if (!skipped.success) return skipped;
        return skipped.value ? { success: true, value: start } : result;
      } finally {
        walk.site = outer;
      }
    };
  }
  /*
   * Total length of a union of intervals.
   */
  function union(intervals: IAutoMovieMeasureSchedule.IPresence[]): number {
    const sorted: IAutoMovieMeasureSchedule.IPresence[] = intervals
      .filter(({ start, end }): boolean => end > start)
      .sort((a, b): number => a.start - b.start);
    let total: number = 0;
    let end: number = -Infinity;
    for (const interval of sorted) {
      if (interval.end <= end) continue;
      total += interval.end - Math.max(interval.start, end);
      end = interval.end;
    }
    return total;
  }

  /*
   * A part of a parallel group before its group starts.
   */
  type IHeldPart = Omit<
    IAutoMovieSchedulePart,
    "start" | "end" | "status" | "siblings" | "progress"
  >;

  /*
   * A part of a parallel group: where it starts, its placing state and end, and
   * the subjects whose actions it holds.
   */
  interface IAutoMovieSchedulePart {
    /*
     * The part.
     */
    node: IAutoMovieComposition;

    /*
     * Its placement, and a sequence's placing from its progress.
     */
    place?: (start: number) => IAutoMovieResult<number, PlacementError, null>;
    advance?: IAdvance;

    /*
     * Its group's start, film seconds.
     */
    start: number;

    /*
     * Its end once placed, film seconds.
     */
    end: number;

    /*
     * Whether it waits, is being placed, or is placed.
     */
    status: AutoMovieSchedulePartStatus;

    /*
     * The subjects of its intents.
     */
    subjects: readonly string[];

    /*
     * The anchors its intents declare.
     */
    anchors: readonly string[];

    /*
     * The names it may refer an anchor by: its `at` parts' anchors, its cuts'
     * `of` and every string its intents' parameters hold.
     */
    references: readonly string[];

    /*
     * Every part of its group, itself included.
     */
    siblings: readonly IAutoMovieSchedulePart[];

    /*
     * How far a sequence part is placed, once a demand placed its leading
     * actions.
     */
    progress?: IAutoMovieScheduleProgress;
  }

  /*
   * How far a sequence is placed: its next part, where that part starts, and the
   * entry its cut waits to name the interrupter of.
   */
  interface IAutoMovieScheduleProgress {
    /*
     * The index of the next part to place.
     */
    next: number;

    /*
     * Where the next part starts, film seconds.
     */
    at: number;

    /*
     * The entry whose cut the next part's leading intent interrupts, if any.
     */
    cut: number | undefined;
  }

  /*
   * A sequence's progress before any part is placed.
   */
  function fresh(start: number): IAutoMovieScheduleProgress {
    return { next: 0, at: start, cut: undefined };
  }

  /*
   * A parallel part's placing state.
   */
  type AutoMovieSchedulePartStatus = "pending" | "placing" | "placed";

  /*
   * The subjects of a composition's intents.
   */
  function subjects(node: IAutoMovieComposition): string[] {
    const out: string[] = [];
    function visit(n: IAutoMovieComposition): void {
      if (n.type === "intent") out.push(n.intent.subject);
      else if (n.type === "at") visit(n.part);
      else n.parts.forEach(visit);
    }
    visit(node);
    return out;
  }

  /*
   * The names a composition may refer an anchor by: the anchor of each `at` part,
   * the `of` of each cut, and every string its intents' parameters hold, where a
   * law names the anchored action it answers. A string that is no anchor's name
   * is read only against the anchors of the parts being placed, so it can at most
   * hold a partner at what they had placed, as a cycle is held.
   */
  function references(node: IAutoMovieComposition): string[] {
    const out: string[] = [];
    function strings(value: unknown): void {
      if (typeof value === "string") out.push(value);
      else if (Array.isArray(value)) value.forEach(strings);
      else if (typeof value === "object" && value !== null)
        Object.values(value).forEach(strings);
    }
    function visit(n: IAutoMovieComposition): void {
      if (n.type === "intent") {
        strings(n.intent.parameters);
        if (n.intent.until?.type === "anchor-event") out.push(n.intent.until.of);
      } else if (n.type === "at") {
        out.push(n.anchor);
        visit(n.part);
      } else n.parts.forEach(visit);
    }
    visit(node);
    return out;
  }

  /*
   * The anchors a composition's intents declare.
   */
  function anchors(node: IAutoMovieComposition): string[] {
    const out: string[] = [];
    function visit(n: IAutoMovieComposition): void {
      if (n.type === "intent") {
        if (n.intent.anchor !== undefined) out.push(n.intent.anchor);
      } else if (n.type === "at") visit(n.part);
      else n.parts.forEach(visit);
    }
    visit(node);
    return out;
  }
}
