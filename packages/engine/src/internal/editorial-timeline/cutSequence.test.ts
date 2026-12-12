import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieViolationKind,
  IAutoMovieCut,
  IAutoMovieEditPlan,
  IAutoMovieSequenceEntry,
  IAutoMovieShot,
} from "@automovie/interface";

import { cutSequence } from "./cutSequence";
import { prepareSequenceEventTimeline } from "./prepareSequenceEventTimeline";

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

function filed(cut: IAutoMovieCut, kind: AutoMovieViolationKind, path: string): boolean {
  return (
    cut.success === false &&
    cut.errors.some(
      (violation): boolean => violation.kind === kind && violation.path === path,
    )
  );
}

describe("cutSequence", (): void => {
  test("keeps the unit-rate seam and reports retimed spans before projecting required events", (): void => {
    const first: IAutoMovieShot = {
      ...shot("first", 1),
      events: [{
        id: "cue", kind: "attach", source: "scriptedCue", time: 0.5,
        actor: "performer", target: "performer", object: "cup", point: null,
        actionIndex: 0, reaction: null,
      }],
    };
    for (const rate of [undefined, 1, 2, Number.MAX_VALUE, Number.MIN_VALUE]) {
      const second: IAutoMovieShot = shot("second", rate === Number.MIN_VALUE ? 1 : 1e-17);
      const entries: IAutoMovieSequenceEntry[] = [
        { shot: first.id, trim: null, transition: null },
        { shot: second.id, trim: null, transition: null, ...(rate === undefined ? {} : { playbackRate: rate }) },
      ];
      const plan: IAutoMovieEditPlan = {
        sequence: { id: "cut", name: "Cut" },
        fps: 24,
        entries,
        requiredEvents: [{ entry: 0, event: "cue" }],
        pacing: "Keep the first cue.",
        continuity: "Cut to the second shot.",
      };
      const cut: IAutoMovieCut = cutSequence(plan, [first, second]);
      const projected: ReturnType<typeof prepareSequenceEventTimeline> =
        prepareSequenceEventTimeline({ ...plan.sequence, fps: plan.fps, shots: entries }, [first, second]);
      if (rate === undefined || rate === 1) {
        assert.ok(cut.success);
        assert.equal(cut.value.runtime, 1);
        assert.equal(cut.value.sequence.shots.length, 2);
        assert.ok(projected.success);
      } else {
        assert.ok(!cut.success);
        assert.equal(cut.value, null);
        assert.equal(cut.errors[0]?.path, "$input.entries[1].playbackRate");
        assert.equal(cut.errors[0]?.value, rate);
        assert.ok(!projected.success);
        assert.equal(projected.errors[0]?.path, "$input.sequence.shots[1].playbackRate");
        assert.equal(projected.errors[0]?.value, rate);
      }
      assert.equal(projected.value?.length, 1);
      assert.equal(projected.value?.[0]?.id, "cue");
      assert.equal(projected.value?.[0]?.globalTime, 0.5);
    }
  });

  test("assembles entries in order and sums their played durations", (): void => {
    const cut: IAutoMovieCut = cutSequence(
      {
        sequence: { id: "seq-duel", name: "the duel" },
        fps: 24,
        entries: [
          { shot: "shot:beat-1", trim: null, transition: null },
          { shot: "shot:beat-2", trim: { start: 0.5, duration: 2 }, transition: null },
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
    assert.equal(cut.success, true);
    if (cut.success !== true) return;
    assert.equal(cut.value.sequence.id, "seq-duel");
    assert.equal(cut.value.sequence.fps, 24);
    assert.deepEqual(
      cut.value.sequence.shots.map((entry: IAutoMovieSequenceEntry): string => entry.shot),
      ["shot:beat-1", "shot:beat-2", "shot:beat-1"],
    );
    // 3 s + the 2 s trim + 3 s, less the 0.5 s dissolve overlap.
    assert.equal(cut.value.runtime, 3 + 2 + 3 - 0.5);
  });

  test("a duplicated source shot id is refused at its second declaration", (): void => {
    const cut: IAutoMovieCut = cutSequence(
      {
        sequence: { id: "seq-duplicate-shot", name: "ambiguous source shots" },
        fps: 24,
        entries: [{ shot: "shot:beat-1", trim: { start: 0, duration: 2.5 }, transition: null }],
        pacing: "n/a",
        continuity: "n/a",
      },
      [shot("shot:beat-1", 1), shot("shot:beat-1", 3)],
    );
    assert.equal(filed(cut, "type", "$shots[1].id"), true);
  });

  test("a zero-length source shot is refused", (): void => {
    const cut: IAutoMovieCut = cutSequence(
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
      [shot("shot:ok", 1), shot("shot:zero", 0)],
    );
    assert.equal(filed(cut, "range", "$shots[1].duration"), true);
  });

  test("a zero frame rate and an empty entry list are both refused", (): void => {
    const cut: IAutoMovieCut = cutSequence(
      {
        sequence: { id: "seq-empty", name: "nothing" },
        fps: 0,
        entries: [],
        pacing: "n/a",
        continuity: "n/a",
      },
      [],
    );
    assert.equal(filed(cut, "range", "$input.fps"), true);
    assert.equal(filed(cut, "type", "$input.entries"), true);
  });
});
