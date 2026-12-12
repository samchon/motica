import { nclose, throwsError } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  type IAutoMovieClassifyPlaybackBoundary,
  type IAutoMovieCut,
  type IAutoMovieEditPlan,
  type IAutoMovieInteractionEvent,
  type IAutoMoviePlaybackEntry,
  type IAutoMoviePlaybackEvent,
  type IAutoMoviePlaybackLayer,
  type IAutoMoviePlaybackSample,
  type IAutoMoviePlaybackTimeline,
  IAutoMovieSequence,
  type IAutoMovieSequenceEntry,
  IAutoMovieShot,
} from "@automovie/interface";

import { AutoMovieEngineEditorial, AutoMovieEnginePlayback } from "../index";

describe("AutoMovieEnginePlayback.playbackFrameSamples", (): void => {
  /**
   * `playbackFrameSamples` samples a sequence frame by frame, restarting each
   * shot's local clock.
   *
   * Sequence: shots "a" and "b", each one second long, hard cut, at 4 fps.
   *
   * Scenarios:
   *
   * 1. Eight frames: a, a, a, a, b, b, b, b, with local times 0, 0.25, 0.5, 0.75 in
   *    each shot.
   * 2. A frame rate of 0 is refused with a message naming "sequence fps", "> 0" and
   *    "0".
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the two-shot schedule, native sample count, restarted local times and nonpositive-rate refusal.
   * @evidence contracts/development/testing.md#behavioral-verification The test calls playbackFrameSamples for a hard-cut two-shot sequence and reads every returned sample, then retries with a zero frame rate.
   * @evidence contracts/development/testing.md#independent-expectations Each one-second shot at four fps contributes exactly four frames at 0, 0.25, 0.5 and 0.75 local seconds. The hard cut starts the second shot at zero. Eight frames and four occurrences of each identity follow from those authored durations.
   */
  test("`playbackFrameSamples` samples a sequence frame by frame, restarting each shot's local clock", (): void => {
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
    const sequence: IAutoMovieSequence = {
      id: "seq",
      name: null,
      fps: 4,
      shots: [
        { shot: "a", trim: null, transition: null },
        { shot: "b", trim: null, transition: null },
      ],
    };
    const samples: IAutoMoviePlaybackSample[] =
      AutoMovieEnginePlayback.playbackFrameSamples(sequence, [
        shot("a", 1),
        shot("b", 1),
      ]);
    assert.equal(samples.length, 8, "count");
    assert.deepEqual(samples.map((s: IAutoMoviePlaybackSample): string => s.shot), ["a", "a", "a", "a", "b", "b", "b", "b"], "shots");
    samples.forEach((s: IAutoMoviePlaybackSample, i: number): void => {
      assert.ok(nclose(s.time, (i % 4) / 4, 1e-12), `time ${i}`);
    });
    assert.ok(throwsError(
        () =>
          AutoMovieEnginePlayback.playbackFrameSamples({ ...sequence, fps: 0 }, [
            shot("a", 1),
          ]),
        ["sequence fps", "> 0", "0"],
      ), "zero fps");
  });
});

describe("AutoMovieEnginePlayback.resolveSequencePlayback", (): void => {
  /**
   * Retain one source range while changing its output duration and timing.
   *
   * Scenarios:
   *
   * 1. A two-second excerpt at 2× and 0.5× takes one and four output seconds.
   * 2. A half-second dissolve samples each excerpt at its own playback rate.
   * 3. A repeated event follows each play.
   * 4. Default playback retains the legacy record. Invalid rates, nonrepresentable
   *    output spans and overlaps longer than the retimed entry are refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios give both rates, per-shot clocks in the dissolve, repeated event timing, legacy compatibility and refused numeric inputs.
   * @evidence contracts/development/testing.md#behavioral-verification The test cuts and resolves the same source twice at different rates. It reads runtime, output placements, local shot and blend clocks and events, then exercises default and malformed rate cases.
   * @evidence contracts/development/testing.md#independent-expectations The two-second source takes one output second at 2x and four at 0.5x. A half-second overlap starts the second play at 0.5 s and leaves 4.5 seconds. The same source event must be projected once for each play using its own rate.
   */
  test("retain one source range while changing its output duration and timing", (): void => {
    const handoff: IAutoMovieInteractionEvent = {
      id: "handoff",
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
      id: "table",
      name: null,
      scene: "table",
      camera: "main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 4,
      events: [handoff],
    };
    const entry: IAutoMovieSequenceEntry = {
      shot: shot.id,
      trim: { start: 0.5, duration: 2 },
      transition: null,
    };
    const plan: IAutoMovieEditPlan = {
      sequence: { id: "at-table", name: "At the table" },
      fps: 24,
      entries: [
        { ...entry, playbackRate: 2 },
        {
          ...entry,
          playbackRate: 0.5,
          transition: { kind: "crossDissolve", duration: 0.5 },
        },
      ],
      pacing: "Compress the first pass and slow the second.",
      continuity: "Replay the same excerpt.",
      requiredEvents: [
        { entry: 0, event: handoff.id },
        { entry: 1, event: handoff.id },
      ],
    };

    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(plan, [shot]);
    if (!cut.success) throw new Error("both plays must retain the handoff");
    assert.ok(cut.value !== null);

    assert.ok(nclose(cut.value.runtime, 4.5), "retimed cut runtime");
    const [fast, slow] = AutoMovieEngineEditorial.sequenceTimeline(
      cut.value.sequence,
      [shot],
    ).entries;
    assert.ok(nclose(fast!.start, 0) &&
        nclose(fast!.played, 1) &&
        nclose(fast!.offset, 0.5) &&
        nclose(slow!.start, 0.5) &&
        nclose(slow!.played, 4) &&
        nclose(slow!.offset, 0.5), "output spans shrink and stretch while both plays keep the source trim");
    const scrubbed: IAutoMoviePlaybackSample | null =
      AutoMovieEnginePlayback.resolveSequencePlayback(cut.value.sequence, [shot], 0.75);
    assert.ok(nclose(scrubbed?.time ?? NaN, 0.625) &&
        nclose(scrubbed?.blend?.time ?? NaN, 2) &&
        nclose(scrubbed?.blend?.alpha ?? NaN, 0.5), "random access samples the same dissolve");
    const replays: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(cut.value.sequence, [shot]).filter(
        (event: IAutoMoviePlaybackEvent): boolean => event.id === handoff.id,
      );
    assert.deepEqual(replays.map((event: IAutoMoviePlaybackEvent): number => event.entry), [0, 1], "one handoff per retained play");
    assert.ok(nclose(replays[0]!.shotTime, 1.5) &&
        nclose(replays[0]!.globalTime, 0.5) &&
        nclose(replays[1]!.globalTime, 2.5), "events project through the inverse rate");

    const legacy: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        entries: [entry, { ...entry, playbackRate: 1 }],
        requiredEvents: [],
      },
      [shot],
    );
    if (!legacy.success) throw new Error("unit rates must be admitted");
    assert.ok(legacy.value !== null);
    assert.deepEqual(legacy.value.sequence.shots, [entry, entry], "unit rate preserves the entry shape");
    // The whole placement is compared, so a `playbackRate` field on it is a
    // difference: the two-second trim plays for two seconds from its 0.5 s start.
    const placement: IAutoMoviePlaybackEntry = {
      entry: 0,
      shot: shot.id,
      start: 0,
      played: 2,
      offset: 0.5,
    };
    assert.deepEqual(AutoMovieEngineEditorial.sequenceTimeline(legacy.value.sequence, [shot]).entries[0]!, placement, "legacy playback placement has no rate field");

    for (const playbackRate of [0, -1, Number.MIN_VALUE]) {
      const invalid: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
        { ...plan, entries: [{ ...entry, playbackRate }], requiredEvents: [] },
        [shot],
      );
      assert.equal(invalid.success ? undefined : invalid.errors[0]?.path, "$input.entries[0].playbackRate", `invalid or unrepresentable rate ${playbackRate}`);
    }
    const underflow: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        entries: [{ ...entry, trim: null, playbackRate: 2 }],
        requiredEvents: [],
      },
      [{ ...shot, duration: Number.MIN_VALUE }],
    );
    assert.equal(underflow.success ? undefined : underflow.errors[0]?.path, "$input.entries[0].playbackRate", "output span underflows to zero");
    assert.ok(throwsError(
        (): unknown =>
          AutoMovieEngineEditorial.sequenceTimeline(
            { ...cut.value.sequence, shots: [{ ...entry, playbackRate: 0 }] },
            [shot],
          ),
        "sequence.shots[0].playbackRate",
      ), "direct layout rejects an invalid rate");

    const overlap: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        ...plan,
        entries: [
          plan.entries[0]!,
          { ...entry, transition: { kind: "crossDissolve", duration: 1.5 } },
        ],
        requiredEvents: [],
      },
      [shot],
    );
    assert.equal(overlap.success ? undefined : overlap.errors[0]?.path, "$input.entries[1].transition.duration", "overlap is bounded by the shortened outgoing output span");
  });
});

describe("AutoMovieEnginePlayback.resolveFromTimeline", (): void => {
  /**
   * Resolve a continuous performance through the public Engine entry point.
   * The engine-node compiler profile runs this same entry without DOM libraries.
   *
   * Scenarios:
   * 1. Admit a two-second continuous performance at four frames per second.
   * 2. Resolve its first, interior and final encoded instants in reverse order.
   * 3. Repeated samples own their records and preserve the authored local clock.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls public cutSequence, sequenceTimeline and resolveFromTimeline, checking admitted runtime, shot identity, local time, absent blend and independently owned samples. The engine-node profile also compiles this real public consumer without browser declarations.
   * @evidence contracts/development/testing.md#independent-expectations The authored two-second shot at four fps has encoded instants i/4 for i from zero through seven, and an untrimmed continuous shot keeps output time as its local time. Hand-authored instants 0, 0.75 and 1.75 supply the oracle without deriving it from the resolver.
   * @evidence contracts/development/common.md#meaningful-documentation A finite two-second performance at four frames per second exercises first, interior and final times in reverse order. Repeated reads keep distinct records and the authored clock.
   */
  test("resolve a continuous performance through the public Engine entry point", (): void => {
    const shot: IAutoMovieShot = {
      id: "continuous-performance",
      name: null,
      scene: "stage",
      camera: "audience",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration: 2,
    };
    const cut: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
      {
        sequence: { id: "continuous-cut", name: "Continuous performance" },
        fps: 4,
        entries: [{ shot: shot.id, trim: null, transition: null }],
        pacing: "One continuous performance.",
        continuity: "No restart across sampled instants.",
      },
      [shot],
    );
    assert.equal(cut.success, true, "continuous cut admitted");
    if (!cut.success) throw new Error("Continuous cut was refused.");
    assert.ok(cut.value !== null);

    const timeline: IAutoMoviePlaybackTimeline = AutoMovieEngineEditorial.sequenceTimeline(
      cut.value.sequence,
      [shot],
    );
    assert.ok(nclose(timeline.runtime, 2), "two-second runtime");
    for (const seconds of [1.75, 0.75, 0]) {
      const sample: IAutoMoviePlaybackSample = AutoMovieEnginePlayback.resolveFromTimeline(
        cut.value.sequence,
        timeline,
        seconds,
      );
      assert.deepEqual(sample.shot, shot.id, "continuous shot");
      assert.ok(nclose(sample.time, seconds), "untrimmed local clock");
      assert.equal(sample.blend, null, "no transition");
    }

    const first: IAutoMoviePlaybackSample = AutoMovieEnginePlayback.resolveFromTimeline(
      cut.value.sequence,
      timeline,
      0.75,
    );
    first.time = 99;
    const repeated: IAutoMoviePlaybackSample = AutoMovieEnginePlayback.resolveFromTimeline(
      cut.value.sequence,
      timeline,
      0.75,
    );
    assert.ok(first !== repeated, "independent sample record");
    assert.ok(nclose(repeated.time, 0.75), "repeated local clock");
  });
});

describe("AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary", (): void => {
  /** Builds an empty-motion shot with a supplied id and span. */
  function shot(id: string, duration: number): IAutoMovieShot {
    return {
      id,
      name: null,
      scene: "scene-yard",
      camera: "cam-main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration,
    };
  }

  /** Whether a result has the expected relation and live shot clocks. */
  function relates(
    result: IAutoMovieClassifyPlaybackBoundary.IResult,
    boundary: "cut" | "continuous" | "discontinuity" | "unavailable",
    before?: readonly [number, string, number],
    after?: readonly [number, string, number],
  ): boolean {
    if ((result.value?.boundary ?? "unavailable") !== boundary)
      return false;
    if (!result.success) return result.value === null && result.errors.length > 0;
    function same(
      end: IAutoMovieClassifyPlaybackBoundary.IEndpoint,
      expected: readonly [number, string, number] | undefined,
    ): boolean {
      return (
        expected === undefined ||
        (end.entry === expected[0] &&
          end.shot === expected[1] &&
          nclose(end.seconds, expected[2]))
      );
    }
    return result.value !== null &&
      same(result.value.before, before) && same(result.value.after, after);
  }

  /**
   * Classify output-frame pairs of a hand-laid cut and pin each edit relation and
   * both retimed shot clocks.
   *
   * Scenarios:
   *
   * 1. Inside one entry, and across a hard cut that resumes the same shot at its
   *    stopped source second, the relation is continuous and the incoming entry
   *    owns its first second.
   * 2. A seam whose incoming trim skips source time, a change of shot and a dissolve
   *    overlap are cuts.
   * 3. A doubled playback rate maps each output step to two shot-local steps.
   * 4. A declared break owns the half-open interval ending at its second.
   * 5. Reversed, pre-start and post-runtime instants, including unbounded ones, are
   *    unavailable.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios distinguish continuous contiguous playback, cuts and dissolves, retimed clocks, declared breaks and unavailable intervals.
   * @evidence contracts/development/testing.md#behavioral-verification The test classifies authored pairs after laying out their public sequence timelines, then inspects the relation and both local times with trim, rate and break variants.
   * @evidence contracts/development/testing.md#independent-expectations Inside one play, two output samples share its source clock. A contiguous hard cut resumes that clock at the stopped source time on the incoming entry. A gap, another shot or overlap changes the edit relation. At rate two a unit output change advances two local units.
   */
  test("classify output-frame pairs of a hand-laid cut and pin each edit relation and both retimed shot clocks", (): void => {
    const shots: IAutoMovieShot[] = [shot("walk", 4), shot("close", 2)];
    const sequence: IAutoMovieSequence = {
      id: "yard",
      name: null,
      fps: 10,
      shots: [
        { shot: "walk", trim: { start: 0, duration: 2 }, transition: null },
        { shot: "walk", trim: { start: 2, duration: 1 }, transition: null },
        { shot: "close", trim: null, playbackRate: 2, transition: null },
        {
          shot: "walk",
          trim: { start: 3, duration: 1 },
          transition: { kind: "crossDissolve", duration: 0.25 },
        },
      ],
    };
    const timeline: IAutoMoviePlaybackTimeline =
      AutoMovieEngineEditorial.sequenceTimeline(sequence, shots);
    function classify(
      before: number,
      after: number,
      discontinuities?: IAutoMovieClassifyPlaybackBoundary.IProps["discontinuities"],
      cut: IAutoMovieSequence = sequence,
      layout: IAutoMoviePlaybackTimeline = timeline,
    ) {
      return AutoMovieEnginePlayback.classifyAutoMoviePlaybackBoundary({
        sequence: cut,
        timeline: layout,
        before,
        after,
        ...(discontinuities === undefined ? {} : { discontinuities }),
      });
    }

    assert.ok(relates(
          classify(1, 1.1),
          "continuous",
          [0, "walk", 1],
          [0, "walk", 1.1],
        ) &&
        relates(classify(1.9, 2), "continuous", [0, "walk", 1.9], [1, "walk", 2]), "one entry and a contiguous seam are continuous");

    const skipped: IAutoMovieSequence = {
      ...sequence,
      shots: sequence.shots.map((entry, index) =>
        index === 1 ? { ...entry, trim: { start: 2.1, duration: 0.9 } } : entry,
      ),
    };
    const skippedTimeline: IAutoMoviePlaybackTimeline =
      AutoMovieEngineEditorial.sequenceTimeline(skipped, shots);
    assert.ok(relates(
          classify(1.9, 2, undefined, skipped, skippedTimeline),
          "cut",
          [0, "walk", 1.9],
          [1, "walk", 2.1],
        ) &&
        relates(classify(2.9, 3), "cut", [1, "walk", 2.9], [2, "close", 0]) &&
        relates(classify(3.7, 3.8), "cut") &&
        relates(
          classify(3.6, 3.7),
          "continuous",
          [2, "close", 1.2],
          [2, "close", 1.4],
        ), "a skipped seam, a change of shot and a dissolve overlap are cuts");

    assert.ok(relates(
        classify(3.1, 3.2),
        "continuous",
        [2, "close", 0.2],
        [2, "close", 0.4],
      ), "a doubled rate doubles the shot-local step");

    const breaks = [{ shot: "walk", seconds: 1.1 }];
    assert.ok(relates(classify(1, 1.1, breaks), "discontinuity") &&
        relates(classify(1.1, 1.2, breaks), "continuous") &&
        relates(
          classify(1, 1.1, [{ shot: "close", seconds: 1.1 }]),
          "continuous",
        ), "a declared break owns the interval ending at its second");

    assert.ok(!classify(1.1, 1).success &&
        !classify(4.7, timeline.runtime).success &&
        !classify(-0.1, 0).success &&
        !classify(-Infinity, 1).success &&
        !classify(1, Infinity).success, "reversed and out-of-timeline instants, including unbounded ones, are unavailable");
  });
});

describe("AutoMovieEnginePlayback.playbackCursor", (): void => {
  /**
   * Builds an authored empty-motion shot with a supplied id and span; its
   * playback entry owns assertions derived from the stated trims, overlap clocks
   * and boundaries.
   */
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

  /**
   * Compares exact categorical playback ids and tolerant clocks/blend weights;
   * cursor-versus-resolver agreement cannot catch a shared playbackSampleAt
   * formula defect.
   */
  function sameSample(
    a: IAutoMoviePlaybackSample,
    b: IAutoMoviePlaybackSample,
  ): boolean {
    if (a.shot !== b.shot) return false;
    if (!nclose(a.time, b.time)) return false;
    if (a.blend === null || b.blend === null) return a.blend === b.blend;
    return (
      a.blend.shot === b.blend.shot &&
      nclose(a.blend.time, b.blend.time) &&
      nclose(a.blend.alpha, b.blend.alpha)
    );
  }

  /**
   * Runs the forward cursor across real layouts and compares shot, local clock
   * and blend fields with the stateless resolver, catching skipped starts,
   * incorrect equal-start precedence and stale cursor position across long
   * edits.
   *
   * Scenarios:
   *
   * 1. Sweep the trimmed/dissolved edit at 240 Hz and observe both shots and a
   *    blend.
   * 2. Compare fresh cursors with random access at every exact entry start.
   * 3. Admit a full-overlap dissolve and preserve incoming authority at equal
   *    starts.
   * 4. Sweep 200 one-second shots at 4 Hz with runtime and visitation checks.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios explain the sequential versus random-access comparison, exact starts, equal-start precedence and the independent long-edit size.
   * @evidence contracts/development/testing.md#behavioral-verification The test walks the public cursor over real timelines and compares the sample's shot, local time and blend fields with random access. Separate cases start exactly at each entry and traverse a 200-shot edit.
   * @evidence contracts/development/testing.md#independent-expectations Random access provides an independent traversal of the same admitted clock for cursor equivalence. The authored overlap expects incoming authority at a tie, and 200 one-second entries provide a known runtime and visitation count.
   */
  test("runs the forward cursor across real layouts and compares shot, local clock and blend fields with the stateless resolver, catching skipped starts, incorrect equal-start precedence and stale cursor position across long edits", (): void => {
    // Hand-laid sequence with a trim and a dissolve: entry starts 0 / 3 / 4.5,
    // runtime 7.5 (the transition overlap [4.5, 5) has entry 1 AND entry 2 live).
    const shots: IAutoMovieShot[] = [
      shot("shot:beat-1", 3),
      shot("shot:beat-2", 4),
    ];
    const sequence: IAutoMovieSequence = {
      id: "seq",
      name: null,
      fps: 24,
      shots: [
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
    };
    const timeline: IAutoMoviePlaybackTimeline = AutoMovieEngineEditorial.sequenceTimeline(
      sequence,
      shots,
    );
    const cursor: (seconds: number) => IAutoMoviePlaybackSample = AutoMovieEnginePlayback.playbackCursor(
      sequence,
      timeline,
    );

    // Dense monotone sweep at 240 Hz across [0, runtime): the cursor sample must
    // equal the scan sample at every instant, and the sweep must actually cross
    // the transition (a blend is produced) and every entry (all shots seen).
    const rate: number = 240;
    const count: number = Math.floor(timeline.runtime * rate);
    let sawBlend: boolean = false;
    const seen: Set<string> = new Set<string>();
    for (let i: number = 0; i < count; ++i) {
      const t: number = i / rate;
      const scan: IAutoMoviePlaybackSample = AutoMovieEnginePlayback.resolveFromTimeline(
        sequence,
        timeline,
        t,
      );
      const cur: IAutoMoviePlaybackSample = cursor(t);
      assert.ok(sameSample(cur, scan), `cursor==scan at t=${t.toFixed(4)}`);
      if (cur.blend !== null) sawBlend = true;
      seen.add(cur.shot);
    }
    assert.ok(sawBlend, "sweep crossed a transition (blend seen)");
    assert.deepEqual([...seen].sort((a: string, b: string): number => a.localeCompare(b)), ["shot:beat-1", "shot:beat-2"], "sweep visited every distinct shot");

    // Exact entry-start instants: at a start the cursor must have advanced onto
    // the new entry (incoming wins), matching the scan.
    for (const start of timeline.entries.map(
      (e: IAutoMoviePlaybackEntry): number => e.start,
    )) {
      const freshCursor: (seconds: number) => IAutoMoviePlaybackSample =
        AutoMovieEnginePlayback.playbackCursor(sequence, timeline);
      assert.ok(sameSample(
          freshCursor(start),
          AutoMovieEnginePlayback.resolveFromTimeline(sequence, timeline, start),
        ), `cursor==scan exactly at entry start ${start}`);
    }

    // A FULL-overlap dissolve (`transition.duration === previousPlayed`) makes two
    // adjacent entry starts EQUAL: entry starts are non-decreasing, not strictly
    // increasing, and cutSequence allows it (only `> previousPlayed` is rejected).
    // The cursor's `start <= seconds` advance must still land on the highest such
    // index (the incoming shot), matching the scan (#1250-adjacent, the corrected
    // playbackCursor invariant).
    const overlapShots: IAutoMovieShot[] = [shot("shot:a", 1), shot("shot:b", 1)];
    const overlapSequence: IAutoMovieSequence = {
      id: "overlap",
      name: null,
      fps: 24,
      shots: [
        { shot: "shot:a", trim: null, transition: null },
        {
          shot: "shot:b",
          trim: null,
          transition: { kind: "crossDissolve", duration: 1 }, // === a's played span
        },
      ],
    };
    assert.equal(AutoMovieEngineEditorial.cutSequence(
        {
          sequence: { id: "overlap", name: "overlap" },
          fps: 24,
          entries: overlapSequence.shots,
          pacing: "a full cross-dissolve from a into b.",
          continuity: "b opens exactly as a ends.",
        },
        overlapShots,
      ).success, true, "cutSequence accepts a full-overlap dissolve (equal adjacent starts)");
    const overlapTimeline: IAutoMoviePlaybackTimeline = AutoMovieEngineEditorial.sequenceTimeline(
      overlapSequence,
      overlapShots,
    );
    assert.ok(nclose(
        overlapTimeline.entries[0]!.start,
        overlapTimeline.entries[1]!.start,
      ), "the full overlap makes the two entry starts equal");
    const overlapCursor: (seconds: number) => IAutoMoviePlaybackSample =
      AutoMovieEnginePlayback.playbackCursor(overlapSequence, overlapTimeline);
    assert.ok(sameSample(
        overlapCursor(overlapTimeline.entries[1]!.start),
        AutoMovieEnginePlayback.resolveFromTimeline(
          overlapSequence,
          overlapTimeline,
          overlapTimeline.entries[1]!.start,
        ),
      ), "at the shared start the cursor lands on the incoming entry, like the scan");

    // Large-N tiling: 200 back-to-back 1 s shots (no trims/transitions), swept
    // per second: the cursor advances across at most 200 entries while the
    // stateless resolver searches again each call; both samples must agree.
    const bigShots: IAutoMovieShot[] = Array.from(
      { length: 200 },
      (_: unknown, i: number): IAutoMovieShot => shot(`shot:beat-${i}`, 1),
    );
    const bigSequence: IAutoMovieSequence = {
      id: "big",
      name: null,
      fps: 24,
      shots: bigShots.map(
        (s: IAutoMovieShot): { shot: string; trim: null; transition: null } => ({
          shot: s.id,
          trim: null,
          transition: null,
        }),
      ),
    };
    const bigTimeline: IAutoMoviePlaybackTimeline = AutoMovieEngineEditorial.sequenceTimeline(
      bigSequence,
      bigShots,
    );
    assert.ok(nclose(bigTimeline.runtime, 200), "large-N runtime");
    const bigCursor: (seconds: number) => IAutoMoviePlaybackSample =
      AutoMovieEnginePlayback.playbackCursor(bigSequence, bigTimeline);
    const bigSeen: Set<string> = new Set<string>();
    for (let i: number = 0; i < 200 * 4; ++i) {
      const t: number = i / 4; // 4 Hz sweep, monotone
      const scan: IAutoMoviePlaybackSample = AutoMovieEnginePlayback.resolveFromTimeline(
        bigSequence,
        bigTimeline,
        t,
      );
      const cur: IAutoMoviePlaybackSample = bigCursor(t);
      assert.ok(sameSample(cur, scan), `large cursor==scan at t=${t}`);
      bigSeen.add(cur.shot);
    }
    assert.equal(bigSeen.size, 200, "large-N visited all 200 shots");
  });
});

describe("AutoMovieEnginePlayback.playbackLayersAt", (): void => {
  /** An authored empty-motion shot of the given id and length. */
  function shot(id: string, duration: number): IAutoMovieShot {
    return {
      id,
      name: null,
      scene: "scene-room",
      camera: "cam-main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration,
    };
  }

  /** Shot A of 3 s and shot B of 4 s. */
  const SHOTS: IAutoMovieShot[] = [shot("shot:a", 3), shot("shot:b", 4)];

  /**
   * A, then B through a one-second fade starting at 2 s, then A again through a
   * one-second cross dissolve starting at 5 s.
   */
  const SEQUENCE: IAutoMovieSequence = {
    id: "seq",
    name: null,
    fps: 24,
    shots: [
      { shot: "shot:a", trim: null, transition: null },
      {
        shot: "shot:b",
        trim: null,
        transition: { kind: "fade", duration: 1 },
      },
      {
        shot: "shot:a",
        trim: null,
        transition: { kind: "crossDissolve", duration: 1 },
      },
    ],
  };

  /** Whether the layers are, in order, the expected entries, times and weights. */
  function layered(
    actual: readonly IAutoMoviePlaybackLayer[],
    expected: readonly {
      entry: number;
      shot: string;
      time: number;
      weight: number;
      live: boolean;
    }[],
  ): boolean {
    return (
      actual.length === expected.length &&
      actual.every(
        (layer: IAutoMoviePlaybackLayer, index: number): boolean =>
          layer.entry === expected[index]!.entry &&
          layer.shot === expected[index]!.shot &&
          layer.live === expected[index]!.live &&
          nclose(layer.time, expected[index]!.time) &&
          nclose(layer.weight, expected[index]!.weight),
      )
    );
  }

  /**
   * A sequence's layers at an instant follow `IAutoMovieTransition`: a fade dips
   * through black, the outgoing shot alone over its first half and the incoming
   * alone over its second, and a cross dissolve stays a plain complementary mix.
   *
   * Scenarios:
   *
   * 1. Outside a transition, at 1 s, the live entry is the one layer at weight 1.
   * 2. At a fade's first instant, 2 s, the outgoing shot is alone at weight 1.
   * 3. At the fade's first quarter, 2.25 s, the outgoing shot is alone at weight
   *    0.5.
   * 4. At the fade's midpoint, 2.5 s, the incoming shot is alone at weight 0: black.
   * 5. At the fade's third quarter, 2.75 s, the incoming shot is alone at weight
   *    0.5.
   * 6. A cross dissolve's quarter, 5.25 s, mixes the outgoing shot at 0.75 and the
   *    incoming at 0.25, and its midpoint mixes both at 0.5; the weights sum to
   *    exactly 1.
   * 7. Every layer's shot and time equal `playbackCursor`'s sample in a 50 Hz sweep,
   *    the live layer the sample's shot and the outgoing layer its blend.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the plain layer, fade quarter and midpoint, dissolve weights and agreement with the playback cursor.
   * @evidence contracts/development/testing.md#behavioral-verification The test reads playbackLayersAt through the declared transitions, then compares layer names and times with independently traversed cursor samples at 50 Hz.
   * @evidence contracts/development/testing.md#independent-expectations The authored one-second fade reaches black halfway and uses a single layer on each half. The dissolve's quarter has complementary 0.75 and 0.25 weights and its midpoint has two weights of 0.5. The cursor comparison separately checks placement across the full sweep.
   */
  test("a sequence's layers at an instant follow `IAutoMovieTransition`", (): void => {
    const timeline: IAutoMoviePlaybackTimeline =
      AutoMovieEngineEditorial.sequenceTimeline(SEQUENCE, SHOTS);
    function at(seconds: number): IAutoMoviePlaybackLayer[] {
      return AutoMovieEnginePlayback.playbackLayersAt(
        SEQUENCE,
        timeline,
        seconds,
      );
    }

    // 1. Direct.
    assert.ok(layered(at(1), [
        { entry: 0, shot: "shot:a", time: 1, weight: 1, live: true },
      ]), "a direct frame is the live shot alone");

    // 2-5. The fade into B, overlapping A's last second.
    assert.ok(layered(at(2), [
        { entry: 0, shot: "shot:a", time: 2, weight: 1, live: false },
      ]), "a fade opens on the outgoing shot at full weight");
    assert.ok(layered(at(2.25), [
        { entry: 0, shot: "shot:a", time: 2.25, weight: 0.5, live: false },
      ]), "a fade's first quarter is the outgoing shot at half weight");
    assert.ok(layered(at(2.5), [
        { entry: 1, shot: "shot:b", time: 0.5, weight: 0, live: true },
      ]), "a fade's midpoint is black");
    assert.ok(layered(at(2.75), [
        { entry: 1, shot: "shot:b", time: 0.75, weight: 0.5, live: true },
      ]), "a fade's third quarter is the incoming shot at half weight");

    // 6. The cross dissolve back into A.
    const quarter: IAutoMoviePlaybackLayer[] = at(5.25);
    assert.ok(layered(quarter, [
        { entry: 1, shot: "shot:b", time: 3.25, weight: 0.75, live: false },
        { entry: 2, shot: "shot:a", time: 0.25, weight: 0.25, live: true },
      ]) && quarter[0]!.weight + quarter[1]!.weight === 1, "a cross dissolve's quarter mixes both shots");
    assert.ok(layered(at(5.5), [
        { entry: 1, shot: "shot:b", time: 3.5, weight: 0.5, live: false },
        { entry: 2, shot: "shot:a", time: 0.5, weight: 0.5, live: true },
      ]), "a cross dissolve's midpoint mixes both shots evenly");

    // 7. The layers sit on the cursor's samples.
    const cursor: (seconds: number) => IAutoMoviePlaybackSample =
      AutoMovieEnginePlayback.playbackCursor(SEQUENCE, timeline);
    let agreed: boolean = true;
    for (let frame: number = 0; frame < 400; ++frame) {
      const seconds: number = frame / 50;
      const sample: IAutoMoviePlaybackSample = cursor(seconds);
      for (const layer of at(seconds))
        if (layer.live)
          agreed &&= layer.shot === sample.shot && layer.time === sample.time;
        else
          agreed &&=
            sample.blend !== null &&
            layer.shot === sample.blend.shot &&
            layer.time === sample.blend.time;
    }
    assert.ok(agreed, "the layers sit on the cursor's samples");
  });
});

describe("AutoMovieEnginePlayback.resolveSequencePlayback", (): void => {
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

  const SHOTS: IAutoMovieShot[] = [
    shot("shot:beat-1", 3),
    shot("shot:beat-2", 4),
  ];

  type Event = NonNullable<IAutoMovieShot["events"]>[number];

  /**
   * Builds the authored event identity, kind, source and shot clock with absent
   * optional subjects; the owning resolver entry independently determines
   * trim-seam and replay placement.
   */
  function event(
    id: string,
    kind: Event["kind"],
    source: Event["source"],
    time: number,
  ): Event {
    return {
      id,
      kind,
      source,
      time,
      actor: null,
      target: null,
      object: null,
      point: null,
      actionIndex: null,
      reaction: null,
    };
  }

  const SEQUENCE: IAutoMovieSequence = {
    id: "seq",
    name: null,
    fps: 24,
    shots: [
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
  };

  /**
   * Calls source timeline, random-access playback and event placement, asserting
   * independent entry clocks, trim offsets, blend weights, structural refusals
   * and emitted event identities/times; a missing seam event or suppressed replay
   * fails the owning scenario.
   *
   * Scenarios:
   *
   * 1. Derive timeline starts and runtime from authored trims and overlap.
   * 2. Resolve a hard-cut shot and a trimmed local clock.
   * 3. Resolve live/outgoing clocks and blend alpha inside the dissolve, then end
   *    the blend.
   * 4. Distinguish the opening from negative and exclusive-end queries.
   * 5. Refuse duplicate/missing shots, an empty sequence and a first-entry
   *    transition.
   * 6. Place trimmed events, order tied ids and return no events without metadata.
   * 7. Emit a contiguous seam once and retain the shot-final event.
   * 8. Retain a hit exactly at a mid-shot cut-away.
   * 9. Emit a replayed hit at each noncontiguous flashback play.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify starts, trim-local offsets, live and outgoing blend clocks, unavailable times, malformed edits and event ownership at replay and seams.
   * @evidence contracts/development/testing.md#behavioral-verification The test lays out and samples the authored edit and projects several event layouts through the same owner. It compares result identities, exact schedule boundaries, local-time values and bounded admission failures.
   * @evidence contracts/development/testing.md#independent-expectations The authored sequence has 7.5 seconds of output. Its second shot starts at film second 3 with a 0.5-second trim, so film second 3.2 reads source 0.7. Half-open bounds exclude the film end and assign a contiguous seam event once without losing a cut-away or replay.
   */
  test("calls source timeline, random-access playback and event placement, asserting independent entry clocks, trim offsets, blend weights, structural refusals and emitted event identities/times", (): void => {
    const timeline: IAutoMoviePlaybackTimeline =
      AutoMovieEngineEditorial.sequenceTimeline(SEQUENCE, SHOTS);
    assert.ok(timeline.entries.length === 3 &&
        timeline.entries.every(
          (entry: IAutoMoviePlaybackEntry, index: number): boolean =>
            nclose(entry.start, [0, 3, 4.5][index]!),
        ), "entry starts");
    assert.ok(nclose(timeline.runtime, 7.5), "runtime");

    function at(t: number): IAutoMoviePlaybackSample | null {
      return AutoMovieEnginePlayback.resolveSequencePlayback(SEQUENCE, SHOTS, t);
    }

    const t1: IAutoMoviePlaybackSample = at(1)!;
    assert.equal(t1.shot, "shot:beat-1", "T=1 shot");
    assert.ok(nclose(t1.time, 1), "T=1 local");
    assert.equal(t1.blend, null, "T=1 hard cut");

    const t32: IAutoMoviePlaybackSample = at(3.2)!;
    assert.equal(t32.shot, "shot:beat-2", "T=3.2 shot");
    assert.ok(nclose(t32.time, 0.7), "T=3.2 trimmed local");
    assert.equal(t32.blend, null, "T=3.2 no blend");

    const t47: IAutoMoviePlaybackSample = at(4.7)!;
    assert.equal(t47.shot, "shot:beat-1", "T=4.7 live shot");
    assert.ok(nclose(t47.time, 0.2), "T=4.7 live local");
    assert.ok(t47.blend !== null &&
        t47.blend.shot === "shot:beat-2" &&
        nclose(t47.blend.time, 2.2) &&
        nclose(t47.blend.alpha, 0.4), "T=4.7 outgoing tail");

    assert.equal(at(5.1)!.blend, null, "T=5.1 past the dissolve");

    assert.equal(at(-1), null, "before the film");
    assert.equal(at(7.5), null, "at the exclusive end");
    const t0: IAutoMoviePlaybackSample = at(0)!;
    assert.ok(t0.shot === "shot:beat-1" && nclose(t0.time, 0), "first frame");
    assert.ok(throwsError(
        (): IAutoMoviePlaybackTimeline =>
          AutoMovieEngineEditorial.sequenceTimeline(SEQUENCE, [
            SHOTS[0]!,
            { ...SHOTS[0]!, duration: 9 },
            SHOTS[1]!,
          ]),
        ['shot id "shot:beat-1"', "shots[1].id"],
      ), "duplicate playback shots reject ambiguous lookup");
    assert.ok(throwsError(
        (): IAutoMoviePlaybackTimeline =>
          AutoMovieEngineEditorial.sequenceTimeline(
            {
              ...SEQUENCE,
              shots: [
                {
                  shot: "shot:missing",
                  trim: { start: 0, duration: 1 },
                  transition: null,
                },
              ],
            },
            SHOTS,
          ),
        ['sequence shot "shot:missing"', "sequence.shots[0].shot"],
      ), "missing trimmed playback shot rejects bad sequence entry");
    assert.ok(throwsError(
        (): IAutoMoviePlaybackTimeline =>
          AutoMovieEngineEditorial.sequenceTimeline(
            { ...SEQUENCE, shots: [] },
            SHOTS,
          ),
        ['sequence "seq"', "at least one shot"],
      ), "empty playback sequence rejects before sampling");
    assert.ok(throwsError(
        (): IAutoMoviePlaybackSample | null =>
          AutoMovieEnginePlayback.resolveSequencePlayback(
            {
              ...SEQUENCE,
              shots: [
                {
                  shot: "shot:beat-1",
                  trim: null,
                  transition: { kind: "crossDissolve", duration: 0.5 },
                },
              ],
            },
            SHOTS,
            0,
          ),
        ["sequence.shots[0].transition", "nothing to transition from"],
      ), "first playback transition rejects missing outgoing entry");
    const eventShots: IAutoMovieShot[] = [
      {
        ...shot("shot:beat-1", 3),
        events: [
          event("a-before", "contact", "sampledProximity", 0.5),
          event("a-in", "hit", "impactOutput", 1.25),
          event("a-z", "contact", "sampledProximity", 1.25),
          event("a-after", "fall", "impactOutput", 2.75),
        ],
      },
      {
        ...shot("shot:beat-2", 4),
        events: [
          event("b-in", "attach", "scriptedCue", 1),
          event("b-after", "release", "scriptedCue", 3),
        ],
      },
    ];
    const eventSequence: IAutoMovieSequence = {
      id: "seq-events",
      name: null,
      fps: 24,
      shots: [
        {
          shot: "shot:beat-1",
          trim: { start: 1, duration: 1.5 },
          transition: null,
        },
        {
          shot: "shot:beat-2",
          trim: { start: 0.5, duration: 2 },
          transition: { kind: "crossDissolve", duration: 0.25 },
        },
      ],
    };
    const events: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(eventSequence, eventShots);
    assert.deepEqual(events.map((e: IAutoMoviePlaybackEvent): string => e.id), ["a-in", "a-z", "b-in"], "sequence events keep only events inside trims");
    assert.ok(nclose(events[0]!.shotTime, 1.25) &&
        nclose(events[0]!.globalTime, 0.25) &&
        events[0]!.entry === 0 &&
        events[0]!.shot === "shot:beat-1" &&
        nclose(events[1]!.shotTime, 1.25) &&
        nclose(events[1]!.globalTime, 0.25) &&
        events[1]!.entry === 0 &&
        events[1]!.shot === "shot:beat-1" &&
        nclose(events[2]!.shotTime, 1) &&
        nclose(events[2]!.globalTime, 1.75) &&
        events[2]!.entry === 1 &&
        events[2]!.shot === "shot:beat-2", "shot-local events are placed on the global clock");
    assert.deepEqual(AutoMovieEngineEditorial.sequenceEventTimeline(SEQUENCE, SHOTS), [], "shots without interaction metadata produce no sequence events");

    // 7. a contiguous trim seam emits the seam event once; the shot end survives
    const seamShots: IAutoMovieShot[] = [
      {
        ...shot("shot:beat-1", 2),
        events: [
          event("seam", "contact", "sampledProximity", 1),
          event("final", "release", "scriptedCue", 2),
        ],
      },
    ];
    const seamEvents: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(
        {
          id: "seq-seam",
          name: null,
          fps: 24,
          shots: [
            {
              shot: "shot:beat-1",
              trim: { start: 0, duration: 1 },
              transition: null,
            },
            {
              shot: "shot:beat-1",
              trim: { start: 1, duration: 1 },
              transition: null,
            },
          ],
        },
        seamShots,
      );
    assert.deepEqual(seamEvents.map((e: IAutoMoviePlaybackEvent): (string | number)[] => [
        e.id,
        e.entry,
      ]), [
        ["seam", 1],
        ["final", 1],
      ], "a seam event emits once and the shot-final event survives");

    // 8. a hit exactly on a mid-shot cut-away survives at the cut (#1061)
    const cutShots: IAutoMovieShot[] = [
      {
        ...shot("shot:beat-1", 4),
        events: [event("hit", "contact", "sampledProximity", 2)],
      },
      shot("shot:beat-2", 1),
    ];
    const cutEvents: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(
        {
          id: "seq-cut",
          name: null,
          fps: 24,
          shots: [
            {
              shot: "shot:beat-1",
              trim: { start: 0, duration: 2 },
              transition: null,
            },
            { shot: "shot:beat-2", trim: null, transition: null },
          ],
        },
        cutShots,
      );
    assert.ok(cutEvents.length === 1 &&
        cutEvents[0]!.id === "hit" &&
        cutEvents[0]!.entry === 0 &&
        nclose(cutEvents[0]!.globalTime, 2), "a hit exactly on a mid-shot cut-away survives at the cut");

    // 9. a flashback's cut keeps its own hit: shot-local coincidence with a
    // non-contiguous entry owns nothing (#1099)
    const flashbackShots: IAutoMovieShot[] = [
      {
        ...shot("shot:beat-1", 4),
        events: [event("hit", "contact", "sampledProximity", 2)],
      },
    ];
    const flashbackEvents: IAutoMoviePlaybackEvent[] =
      AutoMovieEngineEditorial.sequenceEventTimeline(
        {
          id: "seq-flashback",
          name: null,
          fps: 24,
          shots: [
            {
              shot: "shot:beat-1",
              trim: { start: 2, duration: 2 },
              transition: null,
            },
            {
              shot: "shot:beat-1",
              trim: { start: 0, duration: 2 },
              transition: null,
            },
          ],
        },
        flashbackShots,
      );
    assert.ok(flashbackEvents.length === 2 &&
        flashbackEvents.every(
          (event: IAutoMoviePlaybackEvent, index: number): boolean =>
            event.id === "hit" &&
            event.entry === index &&
            nclose(event.globalTime, index === 0 ? 0 : 4),
        ), "a flashback's cut emits the hit at its own global time (per play)");
  });
});

describe("AutoMovieEnginePlayback.playbackShownLayer", (): void => {
  /** An authored empty-motion shot of the given id and length. */
  function shot(id: string, duration: number): IAutoMovieShot {
    return {
      id,
      name: null,
      scene: "scene-room",
      camera: "cam-main",
      cameraMotion: null,
      performances: [],
      objectMotions: [],
      duration,
    };
  }

  /** Shot A of 3 s and shot B of 4 s. */
  const SHOTS: IAutoMovieShot[] = [shot("shot:a", 3), shot("shot:b", 4)];

  /**
   * A, then B through a one-second fade starting at 2 s, then A again through a
   * one-second cross dissolve starting at 5 s.
   */
  const SEQUENCE: IAutoMovieSequence = {
    id: "seq",
    name: null,
    fps: 24,
    shots: [
      { shot: "shot:a", trim: null, transition: null },
      { shot: "shot:b", trim: null, transition: { kind: "fade", duration: 1 } },
      {
        shot: "shot:a",
        trim: null,
        transition: { kind: "crossDissolve", duration: 1 },
      },
    ],
  };

  /**
   * Every per-frame record follows the shot the picture shows most of: the layer
   * with the larger weight, the incoming one on a tie.
   *
   * Scenarios:
   *
   * 1. At a fade's quarter, 2.25 s, where only the outgoing shot is drawn at weight
   *    0.5, the shown layer is the outgoing A of entry 0.
   * 2. At the fade's three-quarter point, 2.75 s, where only the incoming shot is
   *    drawn at weight 0.5, the shown layer is the incoming B of entry 1.
   * 3. At a cross dissolve's quarter, 5.25 s, the outgoing B at 0.75 outweighs the
   *    incoming A at 0.25 and is shown.
   * 4. At the dissolve's midpoint, 5.5 s, both weigh 0.5 and the tie goes to the
   *    incoming A of entry 2.
   * 5. Outside a transition, at 1 s, the live shot is shown.
   * 6. No layers is refused.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify fade and dissolve layer weights, incoming tie ownership and empty-layer refusal.
   * @evidence contracts/development/testing.md#behavioral-verification The test evaluates actual playback layers and calls the shown-layer selector at chosen transition instants.
   * @evidence contracts/development/testing.md#independent-expectations At 2.25 seconds a fade only draws outgoing A at weight 0.5 and at 2.75 seconds it only draws incoming B. At 5.25 seconds B wins the dissolve by weight and at 5.5 incoming A wins the tie.
   */
  test("every per-frame record follows the shot the picture shows most of", (): void => {
    const timeline: IAutoMoviePlaybackTimeline =
      AutoMovieEngineEditorial.sequenceTimeline(SEQUENCE, SHOTS);
    function shown(seconds: number): [number, string] {
      const layer: IAutoMoviePlaybackLayer =
        AutoMovieEnginePlayback.playbackShownLayer(
          AutoMovieEnginePlayback.playbackLayersAt(SEQUENCE, timeline, seconds),
        );
      return [layer.entry, layer.shot];
    }
    assert.deepEqual(shown(2.25), [
      0,
      "shot:a",
    ], "fade quarter shows the outgoing shot");
    assert.deepEqual(shown(2.75), [1, "shot:b"], "fade three-quarter shows the incoming shot");
    assert.deepEqual(shown(5.25), [1, "shot:b"], "dissolve quarter shows the outgoing shot");
    assert.deepEqual(shown(5.5), [2, "shot:a"], "dissolve midpoint ties to the incoming shot");
    assert.deepEqual(shown(1), [
      0,
      "shot:a",
    ], "a plain instant shows the live shot");

    // 6. Nothing to show.
    assert.ok(throwsError((): IAutoMoviePlaybackLayer =>
        AutoMovieEnginePlayback.playbackShownLayer([]),
      ), "no layers is refused");
  });
});
