import assert from "node:assert/strict";
import { nclose } from "@automovie/config";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanHand } from "@automovie/interface";

import type { IHumanVoiceTiming } from "./IHumanVoiceTiming";
import type { Note } from "./Note";
import { prepare as prepareAt } from "./prepare";

const KEYS: IAutoMovieMotionHumanHand.IVoiceInstrument = { type: "keys", prop: "piano", travel: 0.01 };
const PLUCKED: IAutoMovieMotionHumanHand.IVoiceInstrument = {
  type: "fretted", prop: "guitar", strings: [], frets: 19, sound: "pluck",
};
const MUTED: IAutoMovieMotionHumanHand.IVoiceInstrument = { ...PLUCKED, sound: "none" };

/** A quarter-second note at half a second. */
const NOTE: Note = { pitch: 60, time: 0.5, duration: 0.25 };

function prepare(instrument: IAutoMovieMotionHumanHand.IVoiceInstrument, notes: readonly Note[]): IHumanVoiceTiming[] {
  const result: ReturnType<typeof prepareAt> = prepareAt(instrument, notes, 0);
  assert.equal(result.success, true);
  return result.value;
}

function checkTiming(actual: IHumanVoiceTiming[], [expected]: [IHumanVoiceTiming]): void {
  assert.equal(actual.length, 1);
  const timing: IHumanVoiceTiming = actual[0]!;
  assert.deepEqual(Object.keys(timing).sort(), Object.keys(expected).sort());
  assert.equal(timing.site, expected.site);
  for (const key of ["at", "release", "contact", "clear", "attack", "released", "sound"] as const) {
    const time: number | undefined = expected[key];
    if (time === undefined) assert.equal(timing[key], undefined);
    else assert.ok(nclose(timing[key]!, time, 1e-18), key);
  }
}

function refusal(instrument: IAutoMovieMotionHumanHand.IVoiceInstrument, notes: Note[]): IAutoMovieMotionError {
  const result: ReturnType<typeof prepareAt> = prepareAt(instrument, notes, 2);
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  assert.ok(nclose(result.errors[0]!.location!.filmTime!, 2 + Math.max(0, notes.at(-1)!.time), 1e-12));
  return result.errors[0]!;
}

describe("prepare (hand voice timing)", () => {
  test("keeps independent note errors in score order at their film times", (): void => {
    const result: ReturnType<typeof prepareAt> = prepareAt(KEYS, [
      { ...NOTE, duration: 0 },
      { ...NOTE, time: 1, fretTiming: { stop: 0.5 } },
    ], 2);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis),
      ["notes[0].duration", "notes[1].fretTiming"]);
    assert.ok(nclose(result.errors[0]!.location!.filmTime!, 2.5, 1e-12));
    assert.ok(nclose(result.errors[1]!.location!.filmTime!, 3, 1e-12));
  });

  test("occupies an ordinary note from its beat to its release", () => {
    checkTiming(prepare(KEYS, [NOTE]), [{ at: 0.5, release: 0.75, contact: 0.5, clear: 0.75 }]);
  });

  test("touches and clears a key at its authored attack and return", () => {
    checkTiming(prepare(KEYS, [{ ...NOTE, keyTiming: { attack: 0.375, released: 1 } }]), [
      { at: 0.5, release: 0.75, contact: 0.375, clear: 1, attack: 0.375, released: 1 },
    ]);
  });

  test("stops a string at its authored stop and sounds it at the authored crossing", () => {
    checkTiming(prepare(PLUCKED, [{ ...NOTE, fretTiming: { stop: 0.375, sound: 0.625, site: "nut" } }]), [
      { at: 0.5, release: 0.75, contact: 0.375, clear: 0.75, sound: 0.625, site: "nut" },
    ]);
    // A stop exactly on the beat and a crossing exactly on the beat are admitted.
    checkTiming(prepare(PLUCKED, [{ ...NOTE, fretTiming: { stop: 0.5, sound: 0.5 } }]), [
      { at: 0.5, release: 0.75, contact: 0.5, clear: 0.75, sound: 0.5 },
    ]);
  });

  test("refuses timings the instrument cannot use", () => {
    assert.equal(refusal(PLUCKED, [{ ...NOTE, keyTiming: { attack: 0.375, released: 1 } }]).axis, "notes[0].keyTiming");
    assert.equal(refusal(KEYS, [{ ...NOTE, fretTiming: { stop: 0.375 } }]).axis, "notes[0].fretTiming");
    assert.equal(refusal(MUTED, [{ ...NOTE, fretTiming: { stop: 0.375, sound: 0.625 } }]).axis, "notes[0].fretTiming");
  });

  test("refuses unordered key and fret times at each boundary", () => {
    // The attack must precede the beat, and the return must follow the release.
    assert.equal(refusal(KEYS, [{ ...NOTE, keyTiming: { attack: 0.5, released: 1 } }]).axis, "notes[0].keyTiming");
    assert.equal(refusal(KEYS, [{ ...NOTE, keyTiming: { attack: 0.375, released: 0.75 } }]).axis, "notes[0].keyTiming");
    assert.equal(refusal(KEYS, [{ ...NOTE, keyTiming: { attack: -0.125, released: 1 } }]).axis, "notes[0].keyTiming");
    // The stop must come by the beat, and the crossing before the release.
    assert.equal(refusal(PLUCKED, [{ ...NOTE, fretTiming: { stop: 0.625 } }]).axis, "notes[0].fretTiming");
    assert.equal(refusal(PLUCKED, [{ ...NOTE, fretTiming: { stop: 0.375, sound: 0.75 } }]).axis, "notes[0].fretTiming");
    assert.equal(refusal(PLUCKED, [{ ...NOTE, fretTiming: { stop: 0.375, sound: 0.25 } }]).axis, "notes[0].fretTiming");
  });

  test("refuses a note before its predecessor and a duration that does not advance the clock", () => {
    assert.equal(refusal(KEYS, [NOTE, { ...NOTE, time: 0.25 }]).axis, "notes[1].time");
    assert.equal(refusal(KEYS, [{ ...NOTE, duration: 0 }]).axis, "notes[0].duration");
    // 2^53 + 1 rounds back to 2^53 in binary64: the release would equal the beat.
    assert.equal(refusal(KEYS, [{ ...NOTE, time: 2 ** 53, duration: 1 }]).axis, "notes[0].duration");
  });
});
