import { AutoMovieEngineEditorial, AutoMovieEnginePlayback } from "@automovie/engine";
import type {
  IAutoMovieCut,
  IAutoMovieEditPlan,
  IAutoMovieInteractionEvent,
  IAutoMovieShot,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { verifyMotionTakeEditPrefix } from "./verifyMotionTakeEditPrefix";

type Cut = Parameters<typeof verifyMotionTakeEditPrefix>[0];
type Entry = IAutoMovieEditPlan["entries"][number];

const EVENT: IAutoMovieInteractionEvent = {
  id: "grip",
  kind: "attach",
  source: "scriptedCue",
  time: 0.5,
  actor: "hero",
  target: "hero",
  object: "cup",
  point: null,
  actionIndex: 0,
  reaction: null,
};

function shot(id: string, edit: Partial<IAutoMovieShot> = {}): IAutoMovieShot {
  return {
    id,
    name: null,
    scene: "kitchen",
    camera: "main",
    cameraMotion: null,
    performances: [],
    objectMotions: [],
    duration: 2,
    events: [],
    ...edit,
  };
}

function entry(id: string, edit: Partial<Entry> = {}): Entry {
  return { shot: id, trim: null, playbackRate: 1, transition: null, ...edit };
}

/** Cut an edit with the engine and prepare its playback, as the take reader does. */
function cut(entries: Entry[], shots: IAutoMovieShot[], fps: number = 24): Cut {
  const result: IAutoMovieCut = AutoMovieEngineEditorial.cutSequence(
    {
      sequence: { id: "film", name: "Film" },
      fps,
      entries,
      requiredEvents: [],
      pacing: "Even.",
      continuity: "Kept.",
    },
    shots,
  );
  if (!result.success) throw new Error("the fixture edit must cut");
  assert.ok(result.value !== null);
  return {
    sequence: result.value.sequence,
    prepared: AutoMovieEnginePlayback.preparePlaybackTimeline(result.value.sequence, shots),
    shots,
  };
}

/*
 * The original plays A for two seconds, then the Human shot B. The take joins
 * B's source at 1 second, so the audience reaches the join at output 3.
 */
const A: IAutoMovieShot = shot("A");
const B: IAutoMovieShot = shot("B");
const ORIGINAL: Cut = cut([entry("A"), entry("B")], [A, B]);

function verify(branch: Cut): void {
  assert(verifyMotionTakeEditPrefix(ORIGINAL, branch, 1, 1).success);
}

function refuses(branch: Cut, reason: string): void {
  const compared: ReturnType<typeof verifyMotionTakeEditPrefix> = verifyMotionTakeEditPrefix(ORIGINAL, branch, 1, 1);
  assert.equal(compared.success, false);
  assert.equal(compared.errors[0]?.reason, reason);
}

describe("verifyMotionTakeEditPrefix", () => {
  test("admits a branch that only changes what plays after the join", () => {
    verify(cut([entry("A"), entry("B")], [A, B]));
    // A new entry after the join, and B's own performances, are the take.
    verify(cut([entry("A"), entry("B"), entry("C")], [A, shot("B", { performances: [] }), shot("C")]));
    // An event B gains after the join is not yet reached.
    verify(cut([entry("A"), entry("B")], [A, shot("B", { events: [{ ...EVENT, time: 1.5 }] })]));
  });

  test("refuses a branch that changes the joined shot's staging or camera", () => {
    for (const edit of [{ scene: "hall" }, { camera: "wide" }])
      refuses(cut([entry("A"), entry("B")], [A, shot("B", edit)]), "take-anchor: branch changes shot staging or camera B");
  });

  test("refuses a branch that changes the frame rate", () => {
    refuses(cut([entry("A"), entry("B")], [A, B], 25), "take-anchor: branch changes the edit frame rate");
  });

  test("refuses a branch that changes an entry, its placement or its transition before the join", () => {
    // A prior shot played at another rate moves B's start.
    refuses(cut([entry("A", { playbackRate: 2 }), entry("B")], [A, B]), "take-anchor: branch changes edit prefix entry 0");
    refuses(cut([entry("A"), entry("B", { trim: { start: 0.25, duration: 1.75 } })], [A, B]), "take-anchor: branch changes edit prefix entry 1");
    refuses(cut([entry("A"), entry("B", { transition: { kind: "fade", duration: 0.5 } })], [A, B]), "take-anchor: branch changes edit prefix entry 1");
    // Dropping A leaves a different number of entries before the join.
    refuses(cut([entry("B"), entry("B")], [B]), "take-anchor: branch changes edit prefix entry 0");
  });

  test("refuses a branch that changes a prior shot", () => {
    refuses(cut([entry("A"), entry("B")], [shot("A", { name: "Renamed" }), B]), "take-anchor: branch changes prior shot A");
  });

  test("refuses a branch that changes an event reached by the join", () => {
    refuses(cut([entry("A"), entry("B")], [A, shot("B", { events: [EVENT] })]), "take-anchor: branch changes event ownership through the edit prefix");
  });
});
