import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstraintViolation,
  IAutoMovieCut,
  IAutoMovieEditorialMarker,
  IAutoMovieEditPlan,
  IAutoMovieInteractionEvent,
  IAutoMoviePlaybackEditorialMarker,
  IAutoMoviePlaybackEntry,
  IAutoMoviePlaybackEvent,
  IAutoMovieSequenceEntry,
  IAutoMovieShot,
  IAutoMovieTrim,
} from "@automovie/interface";

import { AutoMovieEngineEditorial, AutoMovieEnginePlayback } from "../index";
import { hasViolation } from "../internal/test/archetypes/hasViolation";

test("assembles playable shot sequences and rejects invalid entries", (): void => {
  function shot(id: string, duration: number): IAutoMovieShot {
    return {
      id,
      name: null,
      scene: "scene-duel",
      camera: "cam-main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration,
    };
  }

  const cut = AutoMovieEngineEditorial.cutSequence(
    {
      sequence: { id: "seq-duel", name: "the duel" },
      fps: 24,
      entries: [
        { shot: "shot:beat-1", trim: null, transition: null },
        {
          shot: "shot:beat-2",
          trim: { start: 0.5, duration: 2 },
          transition: null,
        },
        {
          shot: "shot:beat-1",
          trim: null,
          transition: { kind: "crossDissolve", duration: 0.5 },
        },
      ],
      pacing: "hold the charge, snap the strike, breathe on the aftermath.",
      continuity: "the strike ends where the aftermath begins.",
    },
    [shot("shot:beat-1", 3), shot("shot:beat-2", 4)],
  );
  assert.deepEqual(cut.success, true, "success");
  if (cut.success === true) {
    assert.ok(cut.value !== null);
    assert.deepEqual(cut.value.sequence.id, "seq-duel", "sequence id");
    assert.deepEqual(cut.value.sequence.fps, 24, "fps");
    assert.deepEqual(
      cut.value.sequence.shots.map(
        (entry: IAutoMovieSequenceEntry): string => entry.shot,
      ),
      ["shot:beat-1", "shot:beat-2", "shot:beat-1"],
      "order",
    );
    assert.equal(nclose(cut.value.runtime, 7.5, 1e-12), true, "runtime");
  }

  const duplicate = AutoMovieEngineEditorial.cutSequence(
    {
      sequence: { id: "seq-duplicate-shot", name: "ambiguous source shots" },
      fps: 24,
      entries: [
        {
          shot: "shot:beat-1",
          trim: { start: 0, duration: 2.5 },
          transition: null,
        },
      ],
      pacing: "n/a",
      continuity: "n/a",
    },
    [shot("shot:beat-1", 1), shot("shot:beat-1", 3)],
  );
  assert.deepEqual(duplicate.success, false, "duplicate fails");
  assert.equal(
    duplicate.success === false &&
      hasViolation(duplicate, "type", "$shots[1].id"),
    true,
    "duplicate id",
  );

  const empty = shot("shot:zero", 0);
  const zero = AutoMovieEngineEditorial.cutSequence(
    {
      sequence: { id: "seq-bad-shot-duration", name: "bad source shots" },
      fps: 24,
      entries: [
        { shot: "shot:ok", trim: null, transition: null },
        { shot: "shot:zero", trim: null, transition: null },
      ],
      pacing: "n/a",
      continuity: "n/a",
    },
    [shot("shot:ok", 1), empty],
  );
  assert.deepEqual(zero.success, false, "zero duration fails");
  assert.equal(
    zero.success === false && hasViolation(zero, "range", "$shots[1].duration"),
    true,
    "zero duration path",
  );

  const nothing = AutoMovieEngineEditorial.cutSequence(
    {
      sequence: { id: "seq-empty", name: "nothing" },
      fps: 0,
      entries: [],
      pacing: "n/a",
      continuity: "n/a",
    },
    [],
  );
  assert.deepEqual(nothing.success, false, "empty fails");
  assert.equal(
    nothing.success === false && hasViolation(nothing, "range", "$input.fps"),
    true,
    "fps",
  );
  assert.equal(
    nothing.success === false &&
      hasViolation(nothing, "type", "$input.entries"),
    true,
    "entries",
  );
});

describe("AutoMovieEngineEditorial.cutSequence", (): void => {
  /**
   * Symbolic trim bounds become ordinary source spans before timeline projection.
   *
   * Scenarios:
   *
   * 1. Two contiguous retimed plays share an event anchor, which appears once on the
   *    second play.
   * 2. Absent and duplicated ids in the same trim report both bound paths.
   * 3. Reversing the bounds or selecting the same time refuses the span.
   * 4. Two trim forms are refused.
   * 5. A full-shot end that rounds outward retains its exact event after inward
   *    lowering, even for a rate that makes the source tolerance smaller than one
   *    ULP.
   * 6. Distinct events just outside the selected anchors at 1 and 2 seconds are
   *    absent from the exact one-second output and cannot satisfy requirements.
   * 7. At 2×, the same numeric span retains those events in half the output time.
   * 8. Precise hard cuts assign nearby events once when the two entries use
   *    different rates or only one side uses event bounds. A deliberately
   *    authored source gap keeps both its adjacent events in their own plays.
   * 9. A numeric sum that rounds past the next trim's 0.3-second source start
   *    partitions at 0.3 when the incoming play is retimed.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name symbolic event bounds, duplicate or missing identities, improper spans, conflicting trim forms and boundary cases on original and retimed clocks.
   * @evidence contracts/development/testing.md#behavioral-verification The test cuts the supplied shots using symbolic and numeric trims, then projects realized event times through the returned cut. It checks findings by bound path and compares immediately adjacent source events through rate changes and handoff cuts.
   * @evidence contracts/development/testing.md#independent-expectations Authored source timestamps determine the boundary and rate determines output duration, so the shared anchor belongs once to the incoming play. An adjacent representable event outside an exact trim remains outside. A deliberate source gap owns each of its bounding events separately.
   */
  test("symbolic trim bounds become ordinary source spans before timeline projection", (): void => {
    const start: IAutoMovieInteractionEvent = {
      id: "start",
      kind: "attach",
      source: "scriptedCue",
      time: 0.5,
      actor: "performer",
      target: "performer",
      object: "cup",
      point: null,
      actionIndex: 0,
      reaction: null,
    };
    const seam: IAutoMovieInteractionEvent = { ...start, id: "seam", time: 1.5 };
    const end: IAutoMovieInteractionEvent = { ...start, id: "end", time: 3.5 };
    const shot: IAutoMovieShot = {
      id: "handoff",
      name: null,
      scene: "table",
      camera: "main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
      events: [start, seam, end],
    };
    const plan: IAutoMovieEditPlan = {
      sequence: { id: "table-scene", name: "At the table" },
      fps: 24,
      entries: [
        {
          shot: shot.id,
          trim: null,
          trimByEvents: { startEvent: start.id, endEvent: seam.id },
          playbackRate: 2,
          transition: null,
        },
        {
          shot: shot.id,
          trim: null,
          trimByEvents: { startEvent: seam.id, endEvent: end.id },
          playbackRate: 2,
          transition: null,
        },
      ],
      requiredEvents: [{ entry: 1, event: seam.id }],
      pacing: "Move through the handoff.",
      continuity: "Meet at the handoff.",
    };
    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(plan, [shot]);
    if (!cut.success) throw new Error("both symbolic trims must be admitted");
    assert.ok(cut.value !== null);
    assert.ok(nclose(cut.value.runtime, 1.5), "retimed runtime");
    // The whole entry is compared, so a symbolic `trimByEvents` left on the
    // normalized entry is a difference; every bound is an exact binary fraction.
    const normalized: IAutoMovieSequenceEntry[] = cut.value.sequence.shots;
    const expected: IAutoMovieSequenceEntry[] = [
      {
        shot: shot.id,
        trim: { start: 0.5, duration: 1 },
        exactSourceEnd: 1.5,
        transition: null,
        playbackRate: 2,
      },
      {
        shot: shot.id,
        trim: { start: 1.5, duration: 2 },
        exactSourceEnd: 3.5,
        transition: null,
        playbackRate: 2,
      },
    ];
    assert.deepEqual(normalized, expected, "symbolic bounds become the two source spans");
    const seamPlays: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(cut.value.sequence, [shot]).filter(
        (event): boolean => event.id === seam.id,
      );
    assert.ok(seamPlays.length === 1 &&
        seamPlays[0]?.entry === 1 &&
        nclose(seamPlays[0].globalTime, 0.5), "the incoming play alone owns the seam at output 0.5");

    /**
     * Return diagnostics for one placement so a second play cannot supply a
     * missing bound.
     */
    function paths(
      trimByEvents: IAutoMovieEditPlan["entries"][number]["trimByEvents"],
      events: IAutoMovieInteractionEvent[],
      trim: IAutoMovieTrim | null = null,
    ): string[] {
      const result: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        {
          ...plan,
          requiredEvents: [],
          entries: [
            {
              shot: shot.id,
              trim,
              trimByEvents,
              transition: null,
            },
          ],
        },
        [{ ...shot, events }],
      );
      return result.success
        ? []
        : result.errors.map(
            (item: IAutoMovieConstraintViolation): string => item.path,
          );
    }

    const bound: string = "$input.entries[0].trimByEvents";
    const fields: string[] = [bound + ".startEvent", bound + ".endEvent"];
    assert.deepEqual(paths({ startEvent: "missing", endEvent: end.id }, [
        start,
        end,
        { ...end, time: 3 },
      ]), fields, "missing and ambiguous ids");

    const malformed: readonly [
      string,
      NonNullable<IAutoMovieEditPlan["entries"][number]["trimByEvents"]>,
    ][] = [
      ["descending span", { startEvent: end.id, endEvent: start.id }],
      ["equal bounds", { startEvent: start.id, endEvent: start.id }],
    ];
    for (const [label, bounds] of malformed)
      assert.deepEqual(paths(bounds, [start, end]), [bound], label);
    assert.deepEqual(paths({ startEvent: start.id, endEvent: end.id }, [start, end], {
        start: 0,
        duration: 1,
      }), [bound], "numeric and symbolic trim conflict");

    const short: IAutoMovieShot = {
      ...shot,
      duration: 0.009,
      events: [
        { ...start, time: 0.001 },
        { ...end, time: 0.009 },
      ],
    };
    const boundary: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        requiredEvents: [{ entry: 0, event: end.id }],
        entries: [
          {
            shot: short.id,
            trim: null,
            trimByEvents: { startEvent: start.id, endEvent: end.id },
            playbackRate: 1e-10,
            transition: null,
          },
        ],
      },
      [short],
    );
    if (!boundary.success)
      throw new Error("the exact symbolic end must be retained");
    assert.ok(boundary.value !== null);
    const lowered: IAutoMovieTrim = boundary.value.sequence.shots[0]!.trim!;
    assert.ok(lowered.duration === 0.007999999999999998 &&
        lowered.start + lowered.duration < short.duration, "lowered duration is the binary64 predecessor of 0.008");
    assert.ok(boundary.value.sequence.shots[0]!.exactSourceEnd === short.duration &&
        AutoMovieEngineEditorial.sequenceEventTimeline(boundary.value.sequence, [
          short,
        ]).some(
          (event): boolean =>
            event.id === end.id && event.globalTime === boundary.value.runtime,
        ), "the selected end maps exactly to the output end");

    const numeric: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        requiredEvents: [],
        entries: [
          {
            shot: short.id,
            trim: { start: 0.001, duration: 0.008 },
            transition: null,
          },
        ],
      },
      [short],
    );
    assert.deepEqual(numeric.success ? [] : numeric.errors.map((item): string => item.path), ["$input.entries[0].trim"], "numeric overshoot keeps its existing violation path");

    const before: IAutoMovieInteractionEvent = {
      ...start,
      id: "before-start",
      time: 0.9999999995,
    };
    const after: IAutoMovieInteractionEvent = {
      ...end,
      id: "after-end",
      time: 2.0000000005,
    };
    const exactShot: IAutoMovieShot = {
      ...shot,
      events: [before, { ...start, time: 1 }, seam, { ...end, time: 2 }, after],
    };
    const exactPlan: IAutoMovieEditPlan = {
      ...plan,
      entries: [
        {
          shot: exactShot.id,
          trim: null,
          trimByEvents: { startEvent: start.id, endEvent: end.id },
          transition: null,
        },
      ],
      requiredEvents: [],
    };
    /** One authored placement may use numeric or symbolic source bounds. */
    type AutoMovieEditEntry = IAutoMovieEditPlan["entries"][number];
    const exactCases: readonly [string, AutoMovieEditEntry, number][] = [
      ["symbolic", exactPlan.entries[0]!, 1],
      [
        "numeric at 2×",
        {
          shot: shot.id,
          trim: { start: 1, duration: 1 },
          playbackRate: 2,
          transition: null,
        },
        2,
      ],
    ];
    for (const [label, entry, rate] of exactCases) {
      const result: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        { ...exactPlan, entries: [entry] },
        [exactShot],
      );
      if (!result.success) throw new Error(label + " span must be admitted");
      assert.ok(result.value !== null);
      const events: IAutoMoviePlaybackEvent[] =
        AutoMovieEngineEditorial.sequenceEventTimeline(result.value.sequence, [
          exactShot,
        ]);
      assert.deepEqual(events.map((event): string => event.id), [start.id, seam.id, end.id], label + " keeps only the three inside events");
      assert.ok(events[0]?.globalTime === 0 &&
          events[1]?.globalTime === 0.5 / rate &&
          events[2]?.globalTime === 1 / rate, label + " maps source elapsed time through the rate");
    }
    const excluded: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...exactPlan,
        requiredEvents: [before, after].map(
          ({ id }): { entry: number; event: string } => ({ entry: 0, event: id }),
        ),
      },
      [exactShot],
    );
    assert.deepEqual(excluded.success
        ? []
        : excluded.errors.map((item): string => item.path), ["$input.requiredEvents[0].event", "$input.requiredEvents[1].event"], "each excluded event reports its requirement path");

    const seamShot: IAutoMovieShot = {
      ...shot,
      events: [
        { ...start, time: 0 },
        before,
        { ...seam, time: 1 },
        { ...after, time: 1.0000000005 },
        { ...end, time: 2 },
      ],
    };
    const left: AutoMovieEditEntry = {
      shot: seamShot.id,
      trim: { start: 0, duration: 1 },
      transition: null,
    };
    const right: AutoMovieEditEntry = {
      ...left,
      trim: { start: 1, duration: 1 },
    };
    const symbolicLeft: AutoMovieEditEntry = {
      ...left,
      trim: null,
      trimByEvents: { startEvent: start.id, endEvent: seam.id },
    };
    const symbolicRight: AutoMovieEditEntry = {
      ...right,
      trim: null,
      trimByEvents: { startEvent: seam.id, endEvent: end.id },
    };
    const plays: readonly [
      string,
      AutoMovieEditEntry,
      AutoMovieEditEntry,
      number,
    ][] = [
      [
        "faster before",
        { ...left, playbackRate: 2 },
        { ...right, playbackRate: 0.001 },
        1,
      ],
      ["slower before", { ...left, playbackRate: 0.001 }, right, 1],
      ["event bounds before", symbolicLeft, right, 1],
      ["event bounds after", left, symbolicRight, 1],
      [
        "source gap before numeric play",
        symbolicLeft,
        { ...right, trim: { start: 1.0000000005, duration: 0.9999999995 } },
        0,
      ],
      [
        "source gap before event-bounded play",
        left,
        {
          ...symbolicRight,
          trimByEvents: { startEvent: after.id, endEvent: end.id },
        },
        0,
      ],
    ];
    for (const [label, outgoing, incoming, boundaryEntry] of plays) {
      const result: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        {
          ...exactPlan,
          entries: [outgoing, incoming],
          requiredEvents: [{ entry: boundaryEntry, event: seam.id }],
        },
        [seamShot],
      );
      if (!result.success) throw new Error(label + " must be admitted");
      assert.ok(result.value !== null);
      const events: IAutoMoviePlaybackEvent[] =
        AutoMovieEngineEditorial.sequenceEventTimeline(result.value.sequence, [
          seamShot,
        ]);
      assert.deepEqual(events.map((event): [string, number] => [event.id, event.entry]), [
          [start.id, 0],
          [before.id, 0],
          [seam.id, boundaryEntry],
          [after.id, 1],
          [end.id, 1],
        ], label + " partitions the events at the source seam");
      assert.ok(nclose(events[2]?.globalTime ?? NaN, 1 / (outgoing.playbackRate ?? 1)), label + " maps the source second 1 to the end of the first play");
    }

    const decimalShot: IAutoMovieShot = {
      ...shot,
      events: [
        { ...before, time: 0.29999999999999993 },
        { ...seam, time: 0.3 },
        { ...after, time: 0.30000000000000004 },
      ],
    };
    const decimal: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...exactPlan,
        entries: [
          { ...left, trim: { start: 0.1, duration: 0.2 } },
          { ...right, trim: { start: 0.3, duration: 0.3 }, playbackRate: 2 },
        ],
      },
      [decimalShot],
    );
    if (!decimal.success)
      throw new Error("the decimal hard cut must be admitted");
    assert.ok(decimal.value !== null);
    assert.deepEqual(AutoMovieEngineEditorial.sequenceEventTimeline(decimal.value.sequence, [
        decimalShot,
      ]).map((event): [string, number] => [event.id, event.entry]), [
        [before.id, 0],
        [seam.id, 1],
        [after.id, 1],
      ], "decimal boundary uses the incoming source time");
  });

  /**
   * An edit requirement addresses one play of a shot and requires an unambiguous
   * event retained there.
   *
   * Scenarios:
   *
   * 1. The first of two contiguous trims loses a handoff at 1.5 seconds and cannot
   *    borrow it from the second.
   * 2. The second trim retains the handoff at 1.5 output seconds and passes.
   * 3. Two retained events with the required id in one play are ambiguous and fail.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify one occurrence's lost and retained handoff and the ambiguous duplicate that cannot satisfy a required event.
   * @evidence contracts/development/testing.md#behavioral-verification The test runs cutSequence with a required event on each occurrence in turn, then projects the admitted timeline. It checks the required occurrence and the duplicate-id rejection using the actual edited shots.
   * @evidence contracts/development/testing.md#independent-expectations A handoff at the shared source boundary belongs to the second half-open play. The independent fixture puts that occurrence at 1.5 output seconds. Two events with the same ID in one play provide no unique witness for that requirement.
   */
  test("an edit requirement addresses one play of a shot and requires an unambiguous event retained there", (): void => {
    const handoff: IAutoMovieInteractionEvent = {
      id: "cup-handoff",
      kind: "attach",
      source: "scriptedCue",
      time: 1.5,
      actor: "performer",
      target: "performer",
      object: "cup",
      point: null,
      actionIndex: 0,
      reaction: null,
    };
    const shot: IAutoMovieShot = {
      id: "handoff",
      name: null,
      scene: "table",
      camera: "main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 2,
      events: [handoff],
    };
    const plan: IAutoMovieEditPlan = {
      sequence: { id: "table-scene", name: "At the table" },
      fps: 24,
      entries: [
        { shot: shot.id, trim: { start: 0, duration: 1 }, transition: null },
        { shot: shot.id, trim: { start: 1, duration: 1 }, transition: null },
      ],
      pacing: "Hold through the handoff.",
      continuity: "Keep both sides of the handoff in order.",
    };

    const needed: IAutoMovieEditPlan = {
      ...plan,
      requiredEvents: [{ entry: 1, event: handoff.id }],
    };
    const kept: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(needed, [
      shot,
    ]);
    if (!kept.success) throw new Error("the second play must retain the handoff");
    assert.ok(kept.value !== null);
    const events: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(kept.value.sequence, [shot]);
    assert.deepEqual(events.map((event: IAutoMoviePlaybackEvent): [string, number] => [
        event.id,
        event.entry,
      ]), [[handoff.id, 1]], "only the incoming play retains the source event");
    assert.ok(nclose(events[0]!.globalTime, 1.5), "handoff output time");

    const refusals: readonly [
      string,
      IAutoMovieEditPlan,
      IAutoMovieShot,
      string[],
    ][] = [
      [
        "the first play cannot borrow the handoff",
        { ...needed, requiredEvents: [{ entry: 0, event: handoff.id }] },
        shot,
        ["$input.requiredEvents[0].event"],
      ],
      [
        "two retained events are ambiguous",
        needed,
        { ...shot, events: [handoff, { ...handoff, time: 1.75 }] },
        ["$input.requiredEvents[0].event"],
      ],
    ];
    for (const [label, candidate, source, paths] of refusals) {
      const result: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        candidate,
        [source],
      );
      assert.deepEqual(result.success ? [] : result.errors.map((item): string => item.path), paths, label);
    }
  });

  /**
   * Retimed numeric boundaries follow the admitted binary64 source span.
   *
   * Scenarios:
   *
   * 1. The exact sum represented by 0.7 + 0.1 rounds below 0.8. Keep the event at
   *    the reconstructed end, excluding the distinct 0.8 event.
   * 2. A source duration of 1e-17 follows source second 1 and plays for one output
   *    second at rate 1e-17. The source start event belongs to output second zero
   *    even though the numeric end rounds to that same source time.
   * 3. Repeat a one-second trim and then start the same source half a nanosecond
   *    past the trim end, with an equally short overlap on the output clock. The
   *    final ordinary play acquires the seam, while a retimed play does not.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios state the representable decimal boundary, the nearly collapsed retimed span and the expected event ownership across a small overlap.
   * @evidence contracts/development/testing.md#behavioral-verification The test cuts the authored spans, then checks runtime, event identity and entry ownership on the public event timeline.
   * @evidence contracts/development/testing.md#independent-expectations Binary64 inputs 0.7 and 0.1 sum below 0.8. A duration divided by the identical rate plays for one output second. The half-nanosecond overlap and source gap both fit the ordinary tolerance of one nanosecond, and a retimed incoming play requires exact source and output coincidence.
   */
  test("retimed numeric boundaries follow the admitted binary64 source span", (): void => {
    const anchor: IAutoMovieInteractionEvent = {
      id: "anchor",
      kind: "attach",
      source: "scriptedCue",
      time: 0.7999999999999999,
      actor: "performer",
      target: "performer",
      object: "cup",
      point: null,
      actionIndex: 0,
      reaction: null,
    };
    const shot: IAutoMovieShot = {
      id: "handoff",
      name: null,
      scene: "table",
      camera: "main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 2,
      events: [anchor, { ...anchor, id: "next-instant", time: 0.8 }],
    };
    const plan: IAutoMovieEditPlan = {
      sequence: { id: "table-scene", name: "At the table" },
      fps: 24,
      entries: [
        {
          shot: shot.id,
          trim: { start: 0.7, duration: 0.1 },
          playbackRate: 2,
          transition: null,
        },
      ],
      requiredEvents: [{ entry: 0, event: anchor.id }],
      pacing: "Retain the handoff.",
      continuity: "Cut between setup and release.",
    };
    const decimal: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(plan, [
      shot,
    ]);
    if (!decimal.success) throw new Error("the decimal span must be admitted");
    assert.ok(decimal.value !== null);
    expectEvent("rounded numeric end", decimal, shot, 0.05);

    const tiny: IAutoMovieShot = { ...shot, events: [{ ...anchor, time: 1 }] };
    const collapsed: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        entries: [
          {
            ...plan.entries[0]!,
            trim: { start: 1, duration: 1e-17 },
            playbackRate: 1e-17,
          },
        ],
      },
      [tiny],
    );
    if (!collapsed.success) throw new Error("the tiny source span must play");
    assert.ok(collapsed.value !== null);
    assert.ok(collapsed.value.runtime === 1, "retimed output duration");
    expectEvent("opening event in the collapsed source span", collapsed, tiny, 0);

    const repeatedShot: IAutoMovieShot = {
      ...shot,
      events: [{ ...anchor, time: 1 }],
    };
    const repeatCount: number = 64;
    const halfNanosecond: number = 5e-10;
    const variants: readonly { rate: number | undefined; owner: number }[] = [
      { rate: undefined, owner: repeatCount },
      { rate: 2, owner: repeatCount - 1 },
    ];
    for (const { rate, owner } of variants) {
      const repeated: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        {
          ...plan,
          requiredEvents: [],
          entries: [
            ...Array.from(
              { length: repeatCount },
              (): IAutoMovieEditPlan["entries"][number] => ({
                shot: repeatedShot.id,
                trim: { start: 0, duration: 1 },
                transition: null,
              }),
            ),
            {
              shot: repeatedShot.id,
              trim: { start: 1 + halfNanosecond, duration: 0.5 },
              transition: { kind: "crossDissolve", duration: halfNanosecond },
              ...(rate === undefined ? {} : { playbackRate: rate }),
            },
          ],
        },
        [repeatedShot],
      );
      if (!repeated.success) throw new Error("the repeated plays must be admitted");
      assert.ok(repeated.value !== null);
      assert.deepEqual(AutoMovieEngineEditorial.sequenceEventTimeline(repeated.value.sequence, [
          repeatedShot,
        ]).map((event: IAutoMoviePlaybackEvent): number => event.entry), [
          ...Array.from({ length: repeatCount - 1 }, (_, index): number => index),
          owner,
        ], `ownership of repeated seams at rate ${rate ?? 1}`);
    }

    /**
     * A single retained event must map exactly to its endpoint on the output
     * clock.
     */
    function expectEvent(
      label: string,
      result: Extract<IAutoMovieCut, { success: true }>,
      source: IAutoMovieShot,
      time: number,
    ): void {
      assert.ok(result.value !== null, "missing cut");
      const events: IAutoMoviePlaybackEvent[] =
        AutoMovieEngineEditorial.sequenceEventTimeline(result.value.sequence, [source]);
      assert.ok(events.length === 1 &&
          events[0]?.id === anchor.id &&
          events[0].globalTime === time, label);
    }
  });
});

describe("AutoMovieEngineEditorial.sequenceEditorialMarkerTimeline", (): void => {
  /**
   * Project editorial markers through an already laid-out output clock.
   *
   * Scenarios:
   *
   * 1. A seam point belongs only to its incoming play. A range is clipped at both
   *    sides, overlaps the dissolve and appears again on replay.
   * 2. Ties on one play sort by id, and authored source endpoints are retained.
   * 3. A source trim of one second at 2^54 rounds its end onto its opening. The
   *    opening point and a covering range survive on the authored clock, while a
   *    range ending at the opening is excluded.
   *
   * Every value in the fixture is exactly representable in binary64, including
   * the rate-two divisions and the one-eighth-second overlap.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish seam points, clipped ranges, replay, tie ordering and collapsed source windows on the already computed output clock.
   * @evidence contracts/development/testing.md#behavioral-verification The test invokes sequenceEditorialMarkerTimeline for its authored layout and compares placement, clipping, original coordinates and sort order. It supplies a separate large-coordinate layout whose represented endpoint collapses.
   * @evidence contracts/development/testing.md#independent-expectations Exactly representable marker coordinates, rate-two scaling and the one-eighth-second overlap determine the expected placements by interval arithmetic. At 2^54 the one-second source end rounds to its opening, so the authored span still distinguishes the opening point and covering range from the range that ends there.
   */
  test("project editorial markers through an already laid-out output clock", (): void => {
    const reel: IAutoMovieSequenceEntry[] = [
      { shot: "take", trim: { start: 0, duration: 0.75 }, transition: null },
      {
        shot: "take",
        trim: { start: 0.75, duration: 0.75 },
        playbackRate: 2,
        transition: { kind: "crossDissolve", duration: 0.125 },
      },
      {
        shot: "take",
        trim: { start: 0.75, duration: 0.75 },
        playbackRate: 2,
        transition: null,
      },
    ];
    const entries: IAutoMoviePlaybackEntry[] = [
      { entry: 0, shot: "take", start: 0, played: 0.75, offset: 0 },
      {
        entry: 1,
        shot: "take",
        start: 0.625,
        played: 0.375,
        offset: 0.75,
        playbackRate: 2,
      },
      {
        entry: 2,
        shot: "take",
        start: 1,
        played: 0.375,
        offset: 0.75,
        playbackRate: 2,
      },
    ];
    const editorialMarkers: IAutoMovieEditorialMarker[] = [
      { id: "window", label: "Dialogue", startSeconds: 0.25, endSeconds: 1.75 },
      { id: "reply", label: "Reply", startSeconds: 0.75, endSeconds: 0.75 },
      { id: "touch", label: "After trim", startSeconds: 1.5, endSeconds: 2 },
    ];
    const markers: IAutoMoviePlaybackEditorialMarker[] =
      AutoMovieEngineEditorial.sequenceEditorialMarkerTimeline(
        { shots: reel },
        {
          timeline: { entries },
          shotById: new Map([
            ["take", { shot: { duration: 2, editorialMarkers } }],
          ]),
        },
      );
    assert.deepEqual(markers.map(({ id, entry }) => [id, entry]), [
        ["window", 0],
        ["reply", 1],
        ["window", 1],
        ["reply", 2],
        ["window", 2],
      ], "half-open source trim and stable output order");
    const expected: [number, number, number, number][] = [
      [0.25, 0.75, 0.25, 0.75],
      [0.75, 0.75, 0.625, 0.625],
      [0.75, 1.5, 0.625, 1],
      [0.75, 0.75, 1, 1],
      [0.75, 1.5, 1, 1.375],
    ];
    markers.forEach(
      (marker: IAutoMoviePlaybackEditorialMarker, index: number) => {
        const [sourceStart, sourceEnd, outputStart, outputEnd] = expected[index]!;
        assert.ok(marker.shot === "take" &&
            marker.retainedStartSeconds === sourceStart &&
            marker.retainedEndSeconds === sourceEnd &&
            marker.outputStartSeconds === outputStart &&
            marker.outputEndSeconds === outputEnd, `placement ${index} uses clipped source time and remapped output time`);
      },
    );
    assert.ok(markers[4]?.startSeconds === 0.25 && markers[4].endSeconds === 1.75, "the authored range survives clipping");

    const sourceStart: number = 2 ** 54;
    const collapsed: IAutoMoviePlaybackEditorialMarker[] =
      AutoMovieEngineEditorial.sequenceEditorialMarkerTimeline(
        {
          shots: [
            {
              shot: "take",
              trim: { start: sourceStart, duration: 1 },
              transition: null,
            },
          ],
        },
        {
          timeline: {
            entries: [
              {
                entry: 0,
                shot: "take",
                start: 0,
                played: 1,
                offset: sourceStart,
              },
            ],
          },
          shotById: new Map([
            [
              "take",
              {
                shot: {
                  duration: sourceStart + 8,
                  editorialMarkers: [
                    {
                      id: "point",
                      label: "Opening",
                      startSeconds: sourceStart,
                      endSeconds: sourceStart,
                    },
                    {
                      id: "late",
                      label: "Before",
                      startSeconds: sourceStart - 2,
                      endSeconds: sourceStart,
                    },
                    {
                      id: "range",
                      label: "Spanning",
                      startSeconds: sourceStart - 2,
                      endSeconds: sourceStart + 4,
                    },
                  ],
                },
              },
            ],
          ]),
        },
      );
    assert.deepEqual(collapsed.map(({ id }) => id), ["point", "range"], "collapsed source membership");
    assert.ok(collapsed[0]?.outputEndSeconds === 0 &&
        collapsed[1]?.outputEndSeconds === 1 &&
        collapsed[1].retainedStartSeconds === sourceStart &&
        collapsed[1].retainedEndSeconds === sourceStart, "collapsed source retains its positive authored play");
  });

  /**
   * A cut sequence keeps one owner for each same-shot decimal seam.
   *
   * Scenarios:
   *
   * 1. A hard cut at source 0.3 after a trim from 0.1 of duration 0.2 assigns the
   *    seam point only to the incoming entry.
   * 2. Distinct representable points immediately on either side survive, and a
   *    replay retains the seam point in its own entry.
   * 3. Playing the whole source and replaying its last representable interval
   *    keeps both occurrences of the tail marker.
   * 4. A retimed span whose source end rounds back to its start keeps the
   *    opening point and projects a covering range across the entire second.
   *    Neighboring points and a range ending at the opening stay excluded.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Assigns each exact source marker to the correct cut or replay occurrence and handles rounded spans.
   * @evidence contracts/development/testing.md#behavioral-verification Cuts sequences with adjacent decimal markers, a replayed tail and a retimed span with indistinguishable source endpoints, then projects the markers through the cut's prepared playback timeline.
   * @evidence contracts/development/testing.md#independent-expectations The explicitly adjacent source doubles and output-time divisions determine admissible identities and multiplicity. A covering range spans the full output second of the collapsed source interval.
   */
  test("a cut sequence keeps one owner for each same-shot decimal seam", (): void => {
    const before: number = 0.29999999999999993;
    const seam: number = 0.3;
    const after: number = 0.30000000000000004;
    const shot: IAutoMovieShot = {
      id: "scene-take",
      name: null,
      scene: "scene",
      camera: "camera",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      editorialMarkers: [
        { id: "before", label: "Before", startSeconds: before, endSeconds: before },
        { id: "seam", label: "Seam", startSeconds: seam, endSeconds: seam },
        { id: "after", label: "After", startSeconds: after, endSeconds: after },
      ],
      duration: 1,
    };
    function project(
      source: IAutoMovieShot,
      entries: IAutoMovieEditPlan["entries"],
    ): {
      markers: IAutoMoviePlaybackEditorialMarker[];
      entries: IAutoMoviePlaybackEntry[];
    } {
      const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        {
          sequence: { id: "marker-playback", name: "Marker playback" },
          fps: 24,
          entries,
          pacing: "",
          continuity: "",
        },
        [source],
      );
      if (!cut.success) throw new Error("The marker sequence must admit the cut");
      assert.ok(cut.value !== null);
      const playback = AutoMovieEnginePlayback.preparePlaybackTimeline(
        cut.value.sequence,
        [source],
      );
      return {
        markers: AutoMovieEngineEditorial.sequenceEditorialMarkerTimeline(
          cut.value.sequence,
          playback,
        ),
        entries: playback.timeline.entries,
      };
    }

    // 1-2.
    const incoming: IAutoMovieSequenceEntry = {
      shot: shot.id,
      trim: { start: seam, duration: 0.25 },
      transition: null,
    };
    const projected: IAutoMoviePlaybackEditorialMarker[] = project(shot, [
      { ...incoming, trim: { start: 0.1, duration: 0.2 } },
      incoming,
      { ...incoming },
    ]).markers;
    assert.deepEqual(
      projected.map(({ entry, id }) => `${entry}:${id}`),
      ["0:before", "1:seam", "1:after", "2:seam", "2:after"],
      "each source double survives only in its respective plays",
    );
    const expectedTimes: readonly [number, number][] = [
      [before, 0.2],
      [seam, 0.2],
      [after, 0.2],
      [seam, 0.45],
      [after, 0.45],
    ];
    for (const [index, [source, output]] of expectedTimes.entries()) {
      const marker: IAutoMoviePlaybackEditorialMarker | undefined =
        projected[index];
      assert.ok(
        marker !== undefined &&
          marker.startSeconds === source &&
          marker.endSeconds === source &&
          marker.retainedStartSeconds === source &&
          marker.retainedEndSeconds === source &&
          nclose(marker.outputStartSeconds, output, 1e-15) &&
          nclose(marker.outputEndSeconds, output, 1e-15),
        `point ${index} preserves its exact source identity and the replay clock`,
      );
    }

    // 3.
    const tail: number = 0.9999999999999999;
    const tailMarkers: IAutoMoviePlaybackEditorialMarker[] = project(
      {
        ...shot,
        editorialMarkers: [
          { id: "tail", label: "Tail", startSeconds: tail, endSeconds: tail },
        ],
      },
      [
        { ...incoming, trim: null, playbackRate: 4 },
        { ...incoming, trim: { start: tail, duration: 1 - tail } },
      ],
    ).markers;
    assert.deepEqual(
      tailMarkers.map(({ entry }) => entry),
      [0, 1],
      "the full play and the tail replay each keep the marker",
    );
    assert.ok(
      nclose(tailMarkers[0]!.outputStartSeconds, tail / 4, 1e-15) &&
        nclose(tailMarkers[0]!.outputEndSeconds, tail / 4, 1e-15) &&
        nclose(tailMarkers[1]!.outputStartSeconds, 0.25, 1e-15) &&
        nclose(tailMarkers[1]!.outputEndSeconds, 0.25, 1e-15),
      "the fourfold playback places the tail at one quarter of its source time",
    );

    // 4.
    const opening: IAutoMovieEditorialMarker = {
      id: "opening",
      label: "Opening",
      startSeconds: 1,
      endSeconds: 1,
    };
    const followingSourceStart: number = 1 + Number.EPSILON;
    const collapsed = project(
      {
        ...shot,
        duration: 2,
        editorialMarkers: [
          opening,
          { ...opening, id: "before", startSeconds: tail, endSeconds: tail },
          {
            ...opening,
            id: "after",
            startSeconds: followingSourceStart,
            endSeconds: followingSourceStart,
          },
          { ...opening, id: "range", startSeconds: tail, endSeconds: 1.5 },
          { ...opening, id: "touch", startSeconds: tail },
        ],
      },
      [
        {
          ...incoming,
          trim: { start: 1, duration: 1e-17 },
          playbackRate: 1e-17,
        },
        { ...incoming, trim: { start: followingSourceStart, duration: 0.25 } },
      ],
    );
    const firstPlay: IAutoMoviePlaybackEditorialMarker[] =
      collapsed.markers.filter(({ entry }) => entry === 0);
    assert.deepEqual(
      firstPlay.map(({ id }) => id),
      [opening.id, "range"],
      "the opening point and covering range survive the collapsed source span",
    );
    const play: IAutoMoviePlaybackEntry = collapsed.entries[0]!;
    assert.ok(
      nclose(play.start + play.played, 1, 1e-15) &&
        firstPlay[0]!.retainedStartSeconds === 1 &&
        firstPlay[0]!.retainedEndSeconds === 1 &&
        nclose(firstPlay[0]!.outputStartSeconds, 0, 1e-15) &&
        nclose(firstPlay[0]!.outputEndSeconds, 0, 1e-15),
      "the opening marker stays a point at the start of the one-second play",
    );
    assert.ok(
      firstPlay[1]!.retainedStartSeconds === 1 &&
        firstPlay[1]!.retainedEndSeconds === 1 &&
        nclose(firstPlay[1]!.outputStartSeconds, 0, 1e-15) &&
        nclose(firstPlay[1]!.outputEndSeconds, 1, 1e-15),
      "the covering range lasts one output second with rounded source bounds",
    );
  });
});
