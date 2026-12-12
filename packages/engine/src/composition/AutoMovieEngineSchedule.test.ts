import assert from "node:assert/strict";
import type { IAutoMovieCheckLegality, IAutoMovieEvaluateSchedule, IAutoMovieIntent, IAutoMovieMeasureSchedule, IAutoMovieSchedule, IAutoMovieScheduleEntry, IAutoMovieScheduleLaws } from "@automovie/interface";
import { describe, test } from "vitest";
import { AutoMovieEngineComposition } from "./AutoMovieEngineComposition";
import { AutoMovieEngineSchedule } from "./AutoMovieEngineSchedule";

describe("AutoMovieEngineSchedule.prepareAdvanceGrid", (): void => {
  /**
   * `advanceGrid` returns the first grid index after a read one that a movement
   * bound does not certify.
   *
   * Bound: travel(at, j) = j - at, so with margin 5 the indices 1..4 are
   * certified and 5 is the first not.
   *
   * Scenarios:
   *
   * 1. Margin 5 over a grid 0..10 returns 5.
   * 2. Margin 100 certifies the whole grid and returns end + 1 = 11.
   * 3. A margin of 0 certifies nothing and returns at + 1; a read at the grid end
   *    returns at + 1.
   * 4. A bound that is undefined certifies nothing: the next index.
   * 5. From index 4 with margin 2.5 the first uncertified index is 7.
   * 6. A negative bound is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the first uncertified index, the nonzero starting index, the exhausted grid and the zero, missing and negative bounds.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Schedule.advanceGrid with a resident linear distance function and explicit callbacks that return an undefined or negative bound.
   * @evidence contracts/development/testing.md#independent-expectations For a distance of j minus the read index, 5 is the first uncertified index at margin 5, and 7 is the first from index 4 at margin 2.5. Full coverage returns 11, and no certificate advances a single index.
   */
  test("advanceGrid returns the first grid index after a read one that a movement bound does not certify", (): void => {
    function linear(from: number, to: number): number {
      return to - from;
    }
    const advance = AutoMovieEngineSchedule.prepareAdvanceGrid(10, linear);
    const withoutBound = AutoMovieEngineSchedule.prepareAdvanceGrid(
      10,
      () => undefined,
    );
    const negativeBound = AutoMovieEngineSchedule.prepareAdvanceGrid(
      10,
      () => -1,
    );
    assert.deepEqual(advance(0, 5), { success: true, value: 5 }, "first uncertified");
    assert.deepEqual(advance(0, 100), { success: true, value: 11 }, "all certified");
    assert.deepEqual(advance(0, 0), { success: true, value: 1 }, "no margin");
    assert.deepEqual(advance(10, 5), { success: true, value: 11 }, "at the end");
    assert.deepEqual(withoutBound(3, 5), { success: true, value: 4 }, "no bound");
    assert.deepEqual(advance(4, 2.5), { success: true, value: 7 }, "from the middle");
    const refused: ReturnType<typeof negativeBound> = negativeBound(0, 5);
    assert.ok(!refused.success);
    assert.equal(refused.value, 1, "a refused bound still leaves the next index uncertified");
    assert.deepEqual(refused.errors.map(({ kind, path, value }) => [kind, path, value]), [
      ["range", "travel", -1],
    ]);
    assert.match(refused.errors[0]!.reason, /negative/);
  });
});

describe("AutoMovieEngineSchedule.checkLegality", (): void => {
  /**
   * `checkLegality` asks every rule about every entry and reports each non-null
   * answer with the rule id and the entry's index, entry by entry and rule by
   * rule in their declared order.
   *
   * Scenarios, three entries over 3 s:
   *
   * 1. A rule refusing turns and a rule refusing entries that end with the schedule
   *    both fire on the last entry, in rule order, after the turn's own finding
   *    on the middle entry.
   * 2. No rule, or rules that always answer null, report nothing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies entry-major then rule-major findings and the silence of absent rules or null answers.
   * @evidence contracts/development/testing.md#behavioral-verification Supplies Schedule.checkLegality with three entries and rule callbacks depending on both an individual entry and the whole schedule.
   * @evidence contracts/development/testing.md#independent-expectations The middle and final entries are turns. Only the final entry ends at duration 3. Their ordered intersection predicts the three exact rule, entry and detail records.
   */
  test("checkLegality asks every rule about every entry and reports each non-null answer with the rule id and the entry's index, entry by entry and rule by rule in their declared order", (): void => {
    function entry(
      index: number,
      capability: string,
      start: number,
      end: number,
    ): IAutoMovieScheduleEntry {
      return {
        index,
        subject: "a",
        intent: { subject: "a", capability },
        start,
        end,
      };
    }
    const schedule: IAutoMovieSchedule = {
      entries: [
        entry(0, "reach", 0, 1),
        entry(1, "turn", 1, 2),
        entry(2, "turn", 2, 3),
      ],
      end: 3,
    };
    const rules: IAutoMovieCheckLegality.IRule[] = [
      {
        id: "no-turn",
        check: (e: IAutoMovieScheduleEntry): string | null =>
          e.intent.capability === "turn" ? "turned" : null,
      },
      {
        id: "no-last",
        check: (
          e: IAutoMovieScheduleEntry,
          whole: IAutoMovieSchedule,
        ): string | null =>
          e.end === whole.end
            ? `ends at ${e.end} of ${whole.end}`
            : null,
      },
    ];
    assert.deepEqual(AutoMovieEngineSchedule.checkLegality(schedule, rules), [
        { rule: "no-turn", entry: 1, detail: "turned" },
        { rule: "no-turn", entry: 2, detail: "turned" },
        { rule: "no-last", entry: 2, detail: "ends at 3 of 3" },
      ], "every finding, entry by entry and rule by rule");
    assert.deepEqual([
        AutoMovieEngineSchedule.checkLegality(schedule, []),
        AutoMovieEngineSchedule.checkLegality(schedule, [
          { id: "silent", check: (): string | null => null },
        ]),
      ], [[], []], "no rule, or a silent rule, reports nothing");
  });
});

describe("AutoMovieEngineSchedule.prepareEvaluate", (): void => {
  /**
   * `evaluateSchedule` reads one instant: the entries running at it, each with
   * its local time and phase over the half-open span [start, end), and each
   * subject's state from its latest ended entry, where of two ending together the
   * later-indexed one wins.
   *
   * Schedule: `a` reaches 0–1 then turns 1–1.5 and nods 1.25–1.5; `b` dodges
   * 0.5–0.75 then walks 0.75–1 without a state.
   *
   * Scenarios:
   *
   * 1. At 1 s the reach has just ended (its end is exclusive) and the turn has just
   *    begun at local 0, phase 0; `a` reads the reach's state and `b` the
   *    dodge's, since the stateless walk leaves it.
   * 2. At 1.25 s the turn is halfway (local 0.25, phase 0.5) and the nod starts.
   * 3. At 2 s nothing runs, and `a` reads the nod, which ends with the turn but is
   *    indexed after it.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Shows schedule reads at an exclusive end, in an overlap and after all actions, with state persistence and a same-end index tie.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Schedule.evaluate at three authored seconds on five entries with overlapping spans and an entry without a state.
   * @evidence contracts/development/testing.md#independent-expectations At 1.25 s the 0.5 s turn has local time 0.25 and phase 0.5, while the nod is new. Later-indexed nod and last stateful dodge independently determine the final states.
   */
  test("evaluateSchedule reads one instant: the entries running at it, each with its local time and phase over the half-open span [start, end), and each subject's state from its latest ended entry, where of two ending together the later-indexed one wins", (): void => {
    function entry(
      index: number,
      subject: string,
      capability: string,
      start: number,
      end: number,
      state?: string,
    ): IAutoMovieScheduleEntry {
      return {
        index,
        subject,
        intent: { subject, capability },
        start,
        end,
        ...(state === undefined ? {} : { state }),
      };
    }
    const reach: IAutoMovieScheduleEntry = entry(0, "a", "reach", 0, 1, "reach");
    const dodge: IAutoMovieScheduleEntry = entry(
      1,
      "b",
      "dodge",
      0.5,
      0.75,
      "dodge",
    );
    const walk: IAutoMovieScheduleEntry = entry(2, "b", "walk", 0.75, 1);
    const turn: IAutoMovieScheduleEntry = entry(3, "a", "turn", 1, 1.5, "turn");
    const nod: IAutoMovieScheduleEntry = entry(4, "a", "nod", 1.25, 1.5, "nod");
    const schedule: IAutoMovieSchedule = {
      entries: [reach, dodge, walk, turn, nod],
      end: 1.5,
    };
    const evaluate = AutoMovieEngineSchedule.prepareEvaluate(schedule);
    function expected(
      seconds: number,
      active: IAutoMovieEvaluateSchedule.IActive[],
      states: Record<string, unknown>,
    ): IAutoMovieEvaluateSchedule.IInstant {
      return { time: seconds, active, states };
    }

    assert.deepEqual(evaluate(1), expected(1, [{ entry: turn, local: 0, ratio: 0 }], {
        a: "reach",
        b: "dodge",
      }), "at an end the next entry begins");
    assert.deepEqual(evaluate(1.25), expected(
        1.25,
        [
          { entry: turn, local: 0.25, ratio: 0.5 },
          { entry: nod, local: 0, ratio: 0 },
        ],
        { a: "reach", b: "dodge" },
      ), "halfway through the turn the nod starts");
    assert.deepEqual(evaluate(2), expected(2, [], { a: "nod", b: "dodge" }), "after everything the later index wins a shared end");
  });
});

describe("AutoMovieEngineSchedule.measure", (): void => {
  /**
   * `measureSchedule` reads pacing from a schedule: actions per minute, the share
   * of actions that follow the same subject's previous action within the
   * combination gap, each subject's lateral displacement share and idle time over
   * its presence, the share of the runtime with the camera moving (overlaps
   * counted once) and cuts per minute.
   *
   * Schedule, 30 s:
   *
   * - `a` acts at 0–1, 1.25–2 and 5–6;
   * - `b` dodges 0–2 (lateral 0.25, linear 0.25) and walks 2–4 (linear 0.5),
   *   present only over 0–10;
   * - `c` watches 0–30, classified idle;
   * - The camera moves 10–20 and 15–25 and cuts twice, at 20 and at 25.
   *
   * Scenarios:
   *
   * 1. Three actions over half a minute are 6 per minute. Only the second follows
   *    its predecessor within the default 0.5 s gap (0.25 s), a share of 1/3.
   * 2. `a` is busy 1 + 0.75 + 1 = 2.75 s of 30, idle 27.25 s, with no displacement;
   *    `b` moves 0.25 of 1 m laterally, a share of 0.25, and is busy 4 of its 10
   *    present seconds; `c` is idle all 30 s; the camera is busy over the union
   *    10–25, idle 15 s, its zero-length cuts adding nothing.
   * 3. The moving union 10–25 is half the runtime; two cuts are 4 per minute.
   * 4. An empty schedule of no duration measures zero throughout.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names rates, the default combination gap, subject presence and idle time, camera span union and zero-duration results.
   * @evidence contracts/development/testing.md#behavioral-verification Calls Schedule.measure with an in-memory classified schedule and an empty schedule, then compares the returned totals and per-subject records.
   * @evidence contracts/development/testing.md#independent-expectations Three actions and two cuts over 30 s give rates 6 and 4 per minute. One of three actions combines. The overlapping camera spans have union length 15 s, and subject b is idle for 10 minus 4 s with lateral distance one quarter of its total.
   */
  test("measureSchedule reads pacing from a schedule: actions per minute, the share of actions that follow the same subject's previous action within the combination gap, each subject's lateral displacement share and idle time over its presence, the share of the runtime with the camera moving (overlaps counted once) and cuts per minute", (): void => {
    let index: number = 0;
    function entry(
      subject: string,
      capability: string,
      start: number,
      end: number,
    ): IAutoMovieScheduleEntry {
      return {
        index: index++,
        subject,
        intent: { subject, capability },
        start,
        end,
      };
    }
    const schedule: IAutoMovieSchedule = {
      entries: [
        entry("a", "kick", 0, 1),
        entry("a", "kick", 1.25, 2),
        entry("a", "kick", 5, 6),
        entry("b", "dodge", 0, 2),
        entry("b", "walk", 2, 4),
        entry("c", "watch", 0, 30),
        entry("camera", "move", 10, 20),
        entry("camera", "move", 15, 25),
        entry("camera", "cut", 20, 20),
        entry("camera", "cut", 25, 25),
      ],
      end: 30,
    };
    const classify: IAutoMovieMeasureSchedule.IClassify = {
      action: (e: IAutoMovieScheduleEntry): boolean =>
        e.intent.capability === "kick",
      displacement: (
        e: IAutoMovieScheduleEntry,
      ): IAutoMovieMeasureSchedule.IDisplacement =>
        e.intent.capability === "dodge"
          ? { lateral: 0.25, linear: 0.25 }
          : e.intent.capability === "walk"
            ? { lateral: 0, linear: 0.5 }
            : { lateral: 0, linear: 0 },
      idle: (e: IAutoMovieScheduleEntry): boolean =>
        e.intent.capability === "watch",
      presence: (subject: string): IAutoMovieMeasureSchedule.IPresence =>
        subject === "b" ? { start: 0, end: 10 } : { start: 0, end: 30 },
      cameraMoves: (e: IAutoMovieScheduleEntry): boolean =>
        e.intent.capability === "move",
      cut: (e: IAutoMovieScheduleEntry): boolean => e.intent.capability === "cut",
    };
    const expected: IAutoMovieMeasureSchedule.IMeasure = {
      actionsPerMinute: 6,
      combinationShare: 1 / 3,
      subjects: {
        a: { lateralShare: 0, idleDuration: 27.25 },
        b: { lateralShare: 0.25, idleDuration: 6 },
        c: { lateralShare: 0, idleDuration: 30 },
        camera: { lateralShare: 0, idleDuration: 15 },
      },
      cameraMotionShare: 0.5,
      cutsPerMinute: 4,
    };
    assert.deepEqual(AutoMovieEngineSchedule.measure(schedule, classify), expected, "the pacing of the schedule");
    assert.deepEqual(AutoMovieEngineSchedule.measure({ entries: [], end: 0 }, classify), {
        actionsPerMinute: 0,
        combinationShare: 0,
        subjects: {},
        cameraMotionShare: 0,
        cutsPerMinute: 0,
      }, "an empty schedule measures zero");
  });
});

describe("AutoMovieEngineSchedule played cues", (): void => {
  /**
   * Action anchors cue their played events on the film clock.
   *
   * Scenarios:
   *
   * 1. An uncut two-second action cues the responder at its second contact.
   * 2. A cut exactly at the first contact preserves that cue and planned timing.
   * 3. A cut before contact or selection of the abandoned second occurrence refuses.
   * 4. A distinct film-time cue track retains its authored cue.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes a complete action, a cut exactly at contact, an earlier cut, and a film-time track for the same planned second.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public resolver with typed action and cue-track inputs, and reads its placed entries or typed refusal.
   * @evidence contracts/development/testing.md#independent-expectations The fixture declares a two-second action and contact shares 0.25 and 0.75, so the expected event seconds are 0.5 and 1.5 by multiplication. Moving the cut before 0.5 removes both.
   */
  test("action anchors cue their played events on the film clock", (): void => {
    const source: IAutoMovieIntent = {
      subject: "actor",
      capability: "sit",
      anchor: "seat",
    };
    const response: IAutoMovieIntent = {
      subject: "partner",
      capability: "respond",
    };
    function resolve(
      anchor: string,
      index: number,
      until?: IAutoMovieIntent["until"],
    ): AutoMovieEngineSchedule.PlacementResult {
      return AutoMovieEngineSchedule.resolveResult(
        AutoMovieEngineComposition.sequence(
          { ...source, ...(until === undefined ? {} : { until }) },
          AutoMovieEngineComposition.at(anchor, response, 0, {
            event: "contact",
            index,
          }),
        ),
        {
          timing: (intent: IAutoMovieIntent): ReturnType<IAutoMovieScheduleLaws["timing"]> =>
            ({
              success: true,
              value:
                intent.capability === "sit"
                  ? {
                      duration: 2,
                      events: [
                        { name: "contact", time: 0.5 },
                        { name: "contact", time: 1.5 },
                      ],
                    }
                  : { duration: 1 },
            }),
          cues: { "intended-seat": [{ name: "contact", time: 0.5 }] },
        },
      );
    }

    const full = resolve("seat", 1);
    assert.ok(full.success);
    assert.deepEqual(full.value.entries[1]!.start, 1.5, "second played contact");
    const exact = resolve("seat", 0, {
      type: "event",
      event: "contact",
    });
    assert.ok(exact.success);
    assert.deepEqual(exact.value.entries[1]!.start, 0.5, "contact at the exact cut");
    assert.deepEqual(exact.value.entries[0]!.events, [
        { name: "contact", time: 0.5 },
        { name: "contact", time: 1.5 },
      ], "stored timing stays planned");

    const absent = resolve("seat", 0, { type: "share", ratio: 0.125 });
    assert.ok(!absent.success, "cut abandons the planned contact");
    const error = absent.errors[0]!;
    assert.equal(Object.getPrototypeOf(error), Object.prototype);
    assert.ok(error.domain === "schedule" && error.kind === "event" &&
      error.of === "seat" &&
      !error.alternatives.includes("contact"));

    const later = resolve("seat", 1, { type: "event", event: "contact" });
    assert.ok(!later.success, "abandoned later occurrence has no index");
    const authored = resolve("intended-seat", 0, {
      type: "share",
      ratio: 0.125,
    });
    assert.ok(authored.success);
    assert.deepEqual(authored.value.entries[1]!.start, 0.5, "authored cue track is still usable");
  });
});

describe("AutoMovieEngineSchedule.resolveResult index events", (): void => {
  /**
   * A part aligned to an anchor by an occurrence index counts that occurrence of
   * an event, so an index with no event is refused rather than read as the
   * anchor's contact.
   *
   * Scenarios:
   *
   * 1. A part aligned to a 2 s kick anchored "k" with `index` 1 and no event
   *    returns a diagnostic of code `index` whose value is 1 and
   *    whose `of` is "k".
   * 2. The same part aligned with the event `impact` and `index` 0 starts at the
   *    kick's impact, 1.0 s.
   * 3. A timing law demands a sibling sequence. Its second action fails at
   *    film second 2, either aligning to occurrence 3 or reading the cue law.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the typed index refusal when the event is absent and the zero-index impact alignment when present.
   * @evidence contracts/development/testing.md#behavioral-verification Passes two authored compositions to Schedule.resolve and checks both the raised ScheduleError fields and the resolved follower's start.
   * @evidence contracts/development/testing.md#independent-expectations The supplied index value 1 and anchor k determine the error payload. The tagged first impact occurs halfway through the 2 s kick, putting the step at 1 s.
   */
  test("A part aligned to an anchor by an occurrence index counts that occurrence of an event, so an index with no event is refused rather than read as the anchor's contact", (): void => {
    const laws: IAutoMovieScheduleLaws = {
      timing: (intent: IAutoMovieIntent): ReturnType<IAutoMovieScheduleLaws["timing"]> =>
        ({
          success: true,
          value:
            intent.capability === "kick"
              ? {
                  duration: 2,
                  contact: "impact",
                  events: [{ name: "impact", time: 1 }],
                }
              : { duration: 1 },
        }),
    };
    const kick: IAutoMovieIntent = {
      subject: "a",
      capability: "kick",
      anchor: "k",
    };
    const step: IAutoMovieIntent = { subject: "b", capability: "step" };

    // 1. An index with no event.
    const refused = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.sequence(
        kick,
        AutoMovieEngineComposition.at("k", step, 0, { index: 1 }),
      ),
      laws,
    );
    assert.ok(!refused.success);
    const finding = refused.errors[0]!;
    assert.ok(finding.domain === "schedule" && finding.kind === "index" &&
        finding.value === 1 &&
        finding.of === "k", "an index with no event is refused on code index");

    // 2. The same alignment naming its event.
    const placed = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.parallel(
        kick,
        AutoMovieEngineComposition.at("k", step, 0, {
          event: "impact",
          index: 0,
        }),
      ),
      laws,
    );
    assert.ok(placed.success);
    const start: number | undefined = placed.value.entries.find(
      (e: IAutoMovieScheduleEntry): boolean => e.intent.subject === "b",
    )?.start;
    assert.ok(start !== undefined && Math.abs(start - 1) < 1e-12, `aligned to the impact the step starts at 1.0 s (${start})`);

    const alignment = AutoMovieEngineComposition.at("track", step, 0, {
      event: "beat",
      index: 3,
    });
    const group = AutoMovieEngineComposition.parallel(
      { subject: "reader", capability: "read" },
      AutoMovieEngineComposition.sequence(kick, alignment),
    );
    const demanded: AutoMovieEngineSchedule.PlacementError[] = [];
    const dependent: IAutoMovieScheduleLaws = {
      timing(intent, context) {
        if (intent.subject === "reader") {
          const demand: ReturnType<NonNullable<typeof context.demand>> = context.demand!("a");
          if (!demand.success) demanded.push(...demand.errors);
        }
        return { success: true, value: { duration: 2 } };
      },
      instants: () => [{ name: "beat", time: 1 }],
    };
    const diagnosis = AutoMovieEngineSchedule.resolveResult(group, dependent);
    assert.ok(!diagnosis.success);
    assert.equal(diagnosis.value?.end, 2);
    assert.deepEqual(diagnosis.value?.entries.map(({ intent }) => intent), [kick]);
    const placement = diagnosis.errors[0]!;
    assert.deepEqual(demanded, [placement]);
    assert.ok(placement.domain === "schedule" && placement.kind === "index" &&
      placement.site.placement === alignment && placement.site.slot === 2 &&
      placement.site.start === 2 && placement.site.ordinal === 3, "demand retains the failing alignment");
    const payload = new Error("track unavailable");
    const callback = AutoMovieEngineSchedule.resolveResult(group, {
      ...dependent,
      instants: () => {
        throw payload;
      },
    });
    assert.ok(!callback.success);
    assert.deepEqual(callback.value, diagnosis.value);
    const failure = callback.errors[0]!;
    assert.ok(failure.domain === "schedule" && failure.kind === "callback" && failure.axis === "instants" &&
      failure.value === payload && failure.site.placement === alignment &&
      failure.site.slot === 2 && failure.site.start === 2 && failure.site.ordinal === 3, "demand retains the first callback refusal");
  });

  test("a reentrant duplicate anchor leaves only the admitted entry", (): void => {
    const first: IAutoMovieIntent = {
      subject: "first",
      capability: "place",
      anchor: "shared",
    };
    const second: IAutoMovieIntent = {
      subject: "second",
      capability: "place",
      anchor: "shared",
    };
    const result: AutoMovieEngineSchedule.PlacementResult =
      AutoMovieEngineSchedule.resolveResult(
        AutoMovieEngineComposition.parallel(first, second),
        {
          timing(intent, context): ReturnType<IAutoMovieScheduleLaws["timing"]> {
            if (intent.subject === first.subject) context.demand?.(second.subject);
            return { success: true, value: { duration: 1 } };
          },
        },
      );
    assert.ok(!result.success);
    assert.equal(result.errors[0]?.kind, "duplicate");
    assert.deepEqual(result.value?.entries.map(({ intent }) => intent), [second]);
  });
});

describe("AutoMovieEngineSchedule realized anchors", (): void => {
  /**
   * An anchor exposes its realized cues while retaining the placed plan.
   *
   * Scenarios:
   *
   * 1. A cutoff at 1.25 s keeps its exact mark and discards later marks.
   * 2. A bare alignment falls back to the action start when its contact is lost.
   *    Naming the end takes the cutoff, and an anchored cut can use its mark.
   * 3. A law failure keeps its payload and the requesting placement's location.
   */
  test("an anchor exposes its realized cues while retaining the placed plan", (): void => {
    const lead: IAutoMovieIntent = {
      subject: "lead",
      capability: "lead",
      anchor: "carrier",
    };
    const follower: IAutoMovieIntent = {
      subject: "follower",
      capability: "wait",
    };
    const last: IAutoMovieIntent = {
      subject: "last",
      capability: "wait",
      until: { type: "anchor-event", of: "carrier", event: "mark" },
    };
    const laws: IAutoMovieScheduleLaws = {
      timing: (intent: IAutoMovieIntent): ReturnType<IAutoMovieScheduleLaws["timing"]> =>
        ({
          success: true,
          value:
            intent === lead
              ? {
                  duration: 4,
                  contact: "contact",
                  events: [
                    { name: "mark", time: 1.25 },
                    { name: "contact", time: 2 },
                    { name: "mark", time: 3 },
                  ],
                }
              : { duration: 2 },
        }),
      realizedEnd: (entry) => (entry.intent === lead ? 1.25 : undefined),
    };
    const placed = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.parallel(
        lead,
        AutoMovieEngineComposition.at("carrier", follower, 0),
        AutoMovieEngineComposition.at(
          "carrier",
          { ...follower, subject: "closing" },
          0,
          { event: "end" },
        ),
        last,
      ),
      laws,
    );
    assert.ok(placed.success);
    const schedule = placed.value;
    assert.equal(
      schedule.entries.find((entry) => entry.intent === follower)?.start,
      0,
    );
    assert.equal(
      schedule.entries.find((entry) => entry.subject === "closing")?.start,
      1.25,
    );
    assert.equal(
      schedule.entries.find((entry) => entry.intent === last)?.end,
      1.25,
    );
    const original = schedule.entries.find((entry) => entry.intent === lead);
    assert.ok(original);
    assert.equal(original.end, 4);
    assert.equal(original.contact, 2);
    assert.equal(original.events?.[2]?.time, 3);

    const alignment = AutoMovieEngineComposition.at("carrier", follower, 0, {
      event: "mark",
      index: 1,
    });
    const composition = AutoMovieEngineComposition.parallel(lead, alignment);
    const missing = AutoMovieEngineSchedule.resolveResult(composition, laws);
    assert.ok(!missing.success);
    assert.equal(missing.value?.end, 4);
    assert.deepEqual(missing.value?.entries.map(({ intent }) => intent), [lead]);
    const placement = missing.errors[0]!;
    assert.ok(placement.domain === "schedule" && placement.kind === "index");
    assert.equal(placement.site.ordinal, 1);
    assert.equal(placement.site.placement, alignment);

    const payload = new Error("The production could not read its closing second");
    const throwing: IAutoMovieScheduleLaws = {
      ...laws,
      realizedEnd: (): never => {
        throw payload;
      },
    };
    const failed = AutoMovieEngineSchedule.resolveResult(composition, throwing);
    assert.ok(!failed.success);
    const callback = failed.errors[0]!;
    assert.ok(callback.domain === "schedule" && callback.kind === "callback");
    assert.equal(callback.axis, "realizedEnd");
    assert.equal(callback.value, payload);
    assert.equal(callback.site.placement, alignment);
    assert.equal(callback.site.slot, 1);
    assert.equal(callback.site.start, 0);
    assert.equal(callback.site.ordinal, 1);
  });
});
