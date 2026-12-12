import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieScheduleCue,
} from "@automovie/interface";


import { prepareHumanBeatClock } from "./prepareHumanBeatClock";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const cues: readonly IAutoMovieScheduleCue[] = [
  { name: "pulse", time: 9.5 },
  { name: "pulse", time: 10 - 0.5e-9 },
  { name: "noise", time: 10.125 },
  { name: "pulse", time: 10.5 },
  { name: "pulse", time: 11.25 },
  { name: "pulse", time: 12 },
  { name: "pulse", time: 13 },
  { name: "pulse", time: 13 },
];

const cueSource = {
  type: "cues",
  entity: "drums",
  event: "pulse",
} as const satisfies IAutoMovieMotionHumanPhases.IBeatSource;

const context: IAutoMovieMotionHumanActionContext = timingContext(cues);

function timingContext(
  trackCues: readonly IAutoMovieScheduleCue[],
): IAutoMovieMotionHumanActionContext {
  return {
    subject: "clock",
    params: {},
    offset: 10,
    tempo: 2,
    get body(): never {
      return needOnlyTiming();
    },
    get skill(): never {
      return needOnlyTiming();
    },
    get entry(): never {
      return needOnlyTiming();
    },
    prepareAim: needOnlyTiming,
    action: needOnlyTiming,
    performer: needOnlyTiming,
    prop: needOnlyTiming,
    meeting: needOnlyTiming,
    cue: (track: string) => ({ success: true, value: track === "drums" ? trackCues : [] }),
    obstacles: needOnlyTiming,
    random: needOnlyTiming,
    series: needOnlyTiming,
  };
}

function needOnlyTiming(): never {
  throw new Error("The beat clock has no pose or behavior inputs");
}

describe("preparing a beat clock", () => {
  test("lays out tempo beats, bar openings and one-based accents", () => {
    assert.deepEqual(
      requireMotionValue(prepareHumanBeatClock(context, {
        source: { type: "tempo", bpm: 120, offset: 0.25 },
        count: 7,
        meter: 3,
        accents: [2],
      })),
      {
        beats: [0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25],
        bars: [0.25, 1.75, 3.25],
        accents: [0.75, 2.25],
        spans: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
      },
    );

    assert.deepEqual(
      requireMotionValue(prepareHumanBeatClock(context, {
        source: { type: "tempo", bpm: 120 },
        count: 1,
      })),
      { beats: [0], bars: [0], accents: [0], spans: [] },
    );
  });

  test("measures actual cue spans and uses downbeats with the default meter", () => {
    const clock = requireMotionValue(prepareHumanBeatClock(context, { source: cueSource, count: 5 }));
    assert.deepEqual(clock.spans, [0.5, 0.75, 0.75, 1]);
    assert.deepEqual(clock.bars, [0, 3]);
    assert.deepEqual(clock.accents, [0, 3]);

    const regular = requireMotionValue(prepareHumanBeatClock(context, {
      source: { ...cueSource, mode: "regularized" },
      count: 4,
    }));
    for (const span of regular.spans)
      assert.ok(Math.abs(span - 2 / 3) <= 1e-12);
  });

  test("distinguishes invalid inputs from an absent cue track", () => {
    const cases = [
      { props: { source: { type: "tempo", bpm: 0 }, count: 1 }, kind: "parameter", path: "source.bpm" },
      { props: { source: cueSource, count: 1.5 }, kind: "parameter", path: "count" },
      { props: { source: cueSource, count: 2, meter: 0 }, kind: "parameter", path: "meter" },
      { props: { source: cueSource, count: 2, meter: 3, accents: [4] }, kind: "parameter", path: "accents[0]" },
      { props: { source: cueSource, count: 7 }, kind: "parameter", path: "count" },
      { props: { source: cueSource, count: 6 }, kind: "parameter", path: "beat interval" },
      { props: { source: { ...cueSource, event: "absent" }, count: 4 }, kind: "participant", path: "source.entity" },
    ] as const;
    for (const { props, kind, path } of cases) {
      const result = prepareHumanBeatClock(context, props);
      const finding: IAutoMovieMotionError = readMotionFinding(result);
      assert.equal(finding.kind, kind);
      assert.equal(finding.path, path);
      if (path === "beat interval" || props.count === 7) {
        assert.deepEqual(result.value?.beats, [0, 0.5, 1.25, 2, 3]);
        if (props.count === 7 && !result.success)
          assert.equal(result.errors[1]?.path, "beat interval");
      } else assert.equal(result.value, null);
    }
  });
});
