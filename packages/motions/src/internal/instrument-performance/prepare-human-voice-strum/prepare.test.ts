import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanHand } from "@automovie/interface";

import { prepare } from "./prepare";
import type { IVoiceClock } from "./IVoiceClock";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { IHumanVoiceStrum } from "./IHumanVoiceStrum";


const GUITAR: IAutoMovieMotionHumanHand.IVoiceInstrument = {
  type: "fretted",
  prop: "guitar",
  strings: [],
  frets: 19,
  sound: "strum",
};

/** The hands move over [0, 4]; strum times count from 1. */
const CLOCK: IVoiceClock = { start: 0, origin: 1, end: 4 };

/** Chords at 0, 0.5 and 1 s after the origin. */
function voice(
  strums: readonly IAutoMovieMotionHumanHand.IVoiceStrum[] | undefined,
  change: Partial<Pick<IAutoMovieMotionHumanHand.IVoice<string>, "instrument" | "end">> = {},
): Pick<IAutoMovieMotionHumanHand.IVoice<string>, "notes" | "strums" | "instrument" | "end"> {
  return {
    instrument: GUITAR,
    notes: [0, 0, 0.5, 1].map((time: number) => ({ pitch: 52, time, duration: 0.4 })),
    strums,
    ...change,
  };
}

function assertAxis(result: ReturnType<typeof prepare>, axis: string, message?: string): void {
  assert.equal(readMotionFinding(result).axis, axis, message);
}

test("places each envelope on the action clock under its chord's beat", () => {
  const windows: ReadonlyMap<number, IHumanVoiceStrum> | undefined = requireMotionValue(prepare(
    voice([
      { time: 0, start: -0.25, end: 0.25 },
      { time: 1, start: 0.75, end: 1.5 },
    ]),
    CLOCK,
  ));
  assert.deepEqual(
    [...(windows ?? [])],
    [
      [1, { index: 0, start: 0.75, end: 1.25 }],
      [2, { index: 1, start: 1.75, end: 2.5 }],
    ],
  );
});

test("authors no envelope when no strum is given", () => {
  assert.equal(requireMotionValue(prepare(voice(undefined), CLOCK)), undefined);
  assert.equal(requireMotionValue(prepare(voice([]), CLOCK)), undefined);
});

test("refuses strums on an instrument that is not strummed", () => {
  const strums = [{ time: 0, start: -0.25, end: 0.25 }];
  assertAxis(prepare(voice(strums, { instrument: { ...GUITAR, sound: "pluck" } }), CLOCK), "strums");
  assertAxis(
    prepare(voice(strums, { instrument: { type: "keys", prop: "piano", travel: 0.01 } }), CLOCK),
    "strums",
  );
});

test("refuses an envelope off a chord onset or sharing another's beat", () => {
  assertAxis(prepare(voice([{ time: 0.25, start: 0, end: 0.5 }]), CLOCK), "strums[0].time");
  assertAxis(
    prepare(
        voice([
          { time: 0.5, start: 0.25, end: 0.75 },
          { time: 0.5, start: 0.3, end: 0.7 },
        ]),
        CLOCK,
      ),
    "strums[1].time",
  );
});

test("keeps an envelope strictly inside the hands' movement window", () => {
  // Starting with the movement, closing before it opens, or outlasting it.
  for (const [start, end] of [
    [-1, 0.25],
    [0.25, 0.25],
    [-0.25, 3.5],
  ] as const)
    assertAxis(prepare(voice([{ time: 0, start, end }]), CLOCK), "strums[0]", `${start} ${end}`);
  // Ending with the movement holds the strum when the hands stay, not when they leave.
  const last = [{ time: 1, start: 0.75, end: 3 }];
  assert.deepEqual(requireMotionValue(prepare(voice(last), CLOCK))?.get(2), { index: 0, start: 1.75, end: 4 });
  assertAxis(prepare(voice(last, { end: "end" }), CLOCK), "strums[0]");
});
