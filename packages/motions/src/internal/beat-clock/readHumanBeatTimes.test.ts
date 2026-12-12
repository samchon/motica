import type { IAutoMovieMotionHumanActionContext, IAutoMovieScheduleCue } from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, test } from "vitest";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readHumanBeatTimes } from "./readHumanBeatTimes";

/** A drum track's film cues: beats before, at and after the action's start at 2 s. */
const DRUM: readonly IAutoMovieScheduleCue[] = [
  { name: "beat", time: 1.5 },
  { name: "beat", time: 2 },
  { name: "clap", time: 2.25 },
  { name: "beat", time: 2.5 },
  { name: "beat", time: 3.25 },
];

let context: IAutoMovieMotionHumanActionContext;
beforeAll(async (): Promise<void> => {
  const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
    { offset: 2 },
  );
  context = {
    ...entry,
    cue: (track: string) => ({ success: true, value: track === "drum" ? DRUM : [] }),
  };
});

test("spaces tempo beats one period apart from their offset", () => {
  // 120 bpm: 0.5 s apart.
  assert.deepEqual(requireMotionValue(readHumanBeatTimes(context, { type: "tempo", bpm: 120, offset: 0.25 }, 3)), [
    0.25, 0.75, 1.25,
  ]);
  assert.deepEqual(requireMotionValue(readHumanBeatTimes(context, { type: "tempo", bpm: 60 }, 2)), [0, 1]);
  const invalid = readHumanBeatTimes(context, { type: "tempo", bpm: 0 }, 2);
  assert.equal(invalid.value, null);
  const error = readMotionFinding(invalid);
  assert.equal(error.kind, "parameter");
  assert.equal(error.path, "source.bpm");
});

test("reads a track's named cues from the action's start, in action seconds", () => {
  assert.deepEqual(requireMotionValue(readHumanBeatTimes(context, { type: "cues", entity: "drum" }, 3)), [0, 0.5, 1.25]);
  assert.deepEqual(requireMotionValue(readHumanBeatTimes(context, { type: "cues", entity: "drum", event: "clap" }, 1)), [0.25]);
});

test("keeps a cue within a nanosecond before the start, at 0, and drops an earlier one", () => {
  const jittered: IAutoMovieMotionHumanActionContext = {
    ...context,
    cue: () => ({ success: true, value: [
      { name: "beat", time: 2 - 2e-9 },
      { name: "beat", time: 2 - 0.5e-9 },
      { name: "beat", time: 2.5 },
    ] }),
  };
  assert.deepEqual(requireMotionValue(readHumanBeatTimes(jittered, { type: "cues", entity: "drum" }, 2)), [0, 0.5]);
});

test("spreads the inner cues evenly between the first and last when regularized", () => {
  assert.deepEqual(
    requireMotionValue(readHumanBeatTimes(context, { type: "cues", entity: "drum", mode: "regularized" }, 3)),
    [0, 0.625, 1.25],
  );
});

test("refuses a track with no cue from the start, then a count beyond its cues", () => {
  const empty = readHumanBeatTimes(context, { type: "cues", entity: "bass" }, 1);
  assert.equal(empty.value, null);
  assert.equal(readMotionFinding(empty).kind, "participant");
  assert.equal(readMotionFinding(empty).path, "source.entity");
  const short = readHumanBeatTimes(context, { type: "cues", entity: "drum" }, 4);
  assert.deepEqual(short.value, [0, 0.5, 1.25]);
  assert.equal(readMotionFinding(short).kind, "parameter");
  assert.equal(readMotionFinding(short).path, "count");
});
