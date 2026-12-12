import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDanceBeats,
  IAutoMovieScheduleCue,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareDanceBeats } from "./prepareDanceBeats";

describe("prepareDanceBeats", () => {
  test("places free-tempo beats one span after entry and subdivides fractional beats linearly", async () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
    );
    // 120 bpm -> 0.5 s per beat.
    const beats: IAutoMovieMotionHumanDanceBeats = requireMotionValue(prepareDanceBeats(
      context,
      120,
      4,
      undefined,
    ));
    assert.ok(Math.abs(beats.period - 0.5) <= 1e-12);
    assert.ok(Math.abs(beats.lead - 0.5) <= 1e-12);
    assert.equal(beats.count, 4);
    assert.ok(Math.abs(beats.at(1) - 0.5) <= 1e-12);
    assert.ok(Math.abs(beats.at(2.5) - 1.25) <= 1e-12);
    assert.ok(Math.abs(beats.at(4) - 2.0) <= 1e-12);
  });

  test("distinguishes exact per-cue subdivision from regularized mean-period locking and single-beat leads", async () => {
    const base: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
      { offset: 1 },
    );
    const cues: readonly IAutoMovieScheduleCue[] = [
      { name: "beat", time: 0.4 },
      { name: "beat", time: 1.2 },
      { name: "beat", time: 1.7 },
      { name: "beat", time: 2.5 },
    ];
    const context: IAutoMovieMotionHumanActionContext = {
      ...base,
      cue: (track: string) => ({ success: true, value: track === "music" ? cues : [] }),
    };

    // Post-entry cues at [0.2, 0.7, 1.5] -> mean period = (1.5 - 0.2) / 2 = 0.65 s.
    const exact: IAutoMovieMotionHumanDanceBeats = requireMotionValue(prepareDanceBeats(
      context,
      120,
      3,
      { of: "music", mode: "exact" },
    ));
    assert.ok(Math.abs(exact.lead - 0.2) <= 1e-12);
    assert.ok(Math.abs(exact.period - 0.65) <= 1e-12);
    assert.ok(Math.abs(exact.at(1) - 0.2) <= 1e-12);
    assert.ok(Math.abs(exact.at(1.5) - 0.45) <= 1e-12);
    assert.ok(Math.abs(exact.at(2) - 0.7) <= 1e-12);
    assert.ok(Math.abs(exact.at(2.5) - 1.1) <= 1e-12);
    assert.ok(Math.abs(exact.at(4) - 2.15) <= 1e-12);

    const regular: IAutoMovieMotionHumanDanceBeats = requireMotionValue(prepareDanceBeats(
      context,
      120,
      3,
      { of: "music", mode: "regularized" },
    ));
    assert.ok(Math.abs(regular.at(2) - 0.85) <= 1e-12);
    assert.ok(Math.abs(regular.at(3) - 1.5) <= 1e-12);

    const single: IAutoMovieMotionHumanDanceBeats = requireMotionValue(prepareDanceBeats(
      context,
      120,
      1,
      { of: "music" },
    ));
    assert.ok(Math.abs(single.lead - 0.2) <= 1e-12);
    assert.ok(Math.abs(single.period - 0.5) <= 1e-12);
  });

  test("refuses non-positive bpm, non-whole beat counts, and cue tracks with too few post-entry beats", async () => {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      await humanFixtureBody("m-average"),
      {},
      { offset: 5 },
    );
    const empty: IAutoMovieMotionHumanActionContext = {
      ...context,
      cue: () => ({ success: true, value: [] }),
    };
    const cases = [
      { result: prepareDanceBeats(empty, 0, 2, undefined), path: "bpm" },
      { result: prepareDanceBeats(empty, 120, 0.4, undefined), path: "count" },
      { result: prepareDanceBeats(empty, 120, 2, { of: "empty" }), path: "lock" },
    ];
    for (const { result, path } of cases) {
      assert.equal(result.value, null);
      const finding = readMotionFinding(result);
      assert.equal(finding.kind, "parameter");
      assert.equal(finding.path, path);
    }
  });
});
