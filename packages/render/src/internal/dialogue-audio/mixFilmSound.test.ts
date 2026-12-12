import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieConstraintError, IAutoMovieFilmSound, IAutoMovieMixFilmSound, IAutoMovieProductionSoundEvent } from "@automovie/interface";

import { createDialogueReceiptFixture } from "../test/engine/createDialogueReceiptFixture";
import { requireVideoValue } from "../test/requireVideoValue";
import { mixFilmSound } from "./mixFilmSound";

describe("mixFilmSound", (): void => {
  /** A 1 kHz tone of amplitude 0.25, about -16 LUFS, inside the mix's correction. */
  const speech: Float32Array = Float32Array.from(
    { length: 24_000 },
    (_: unknown, index: number): number => 0.25 * Math.sin((2 * Math.PI * 1000 * index) / 48_000),
  );
  const line = createDialogueReceiptFixture({ line: "l1", text: "hello", samples: speech, sampleRate: 48_000 });
  const tone = createDialogueReceiptFixture({ line: "cue", text: "x", samples: new Float32Array(48_000).fill(0.1), sampleRate: 48_000 });
  const files: Map<string, Uint8Array> = new Map([
    ["l1.pcm", line.pcm],
    ["l1.json", line.receiptBytes],
    ["cue.wav", tone.pcm],
    ["line.wav", line.pcm],
  ]);
  const dialogue: IAutoMovieFilmSound.ILine = {
    id: "l1",
    text: "hello",
    language: "en",
    startFrame: 0,
    pcm: "l1.pcm",
    receipt: "l1.json",
  };
  const effect: IAutoMovieFilmSound.ICue = {
    id: "door",
    asset: "cue.wav",
    sourceDurationFrames: 24,
    sourceOffsetFrame: 0,
    startFrame: 24,
    durationFrames: 24,
    gain: 1,
    fadeInFrames: 0,
    fadeOutFrames: 0,
    bus: "effects",
  };

  /** A wooden door struck at 2 m/s on frame 14, between the line's end (frame 12) and the cue's start (frame 24). */
  const knock: IAutoMovieProductionSoundEvent = {
    id: "0:yard:knock",
    shot: "yard",
    event: "knock",
    kind: "contact",
    frame: 14,
    timeSeconds: 14 / 24,
    emitter: { x: 1, y: 0, z: -2 },
    listener: { x: 0, y: 0, z: 0 },
    distanceMeters: Math.hypot(1, 2),
    memberCount: 1,
    spreadRadiusMeters: 0,
    densityGain: 1,
    pan: 1 / Math.hypot(1, 2),
    attenuation: 1 / (1 + 0.08 * 5),
    contact: { participants: [{ subject: "door", material: "wood", sizeMeters: 0.9 }], impactSpeed: 2 },
    seed: 7,
  };

  /** Mix a 48-frame 24 fps film, recording every host read. */
  async function mix(
    patch: Partial<IAutoMovieFilmSound> = {},
    reads: string[] = [],
    events?: IAutoMovieMixFilmSound.IEvents,
  ): Promise<IAutoMovieMixFilmSound.IResult> {
    return requireVideoValue(await attempt(patch, reads, events));
  }
  function attempt(
    patch: Partial<IAutoMovieFilmSound> = {},
    reads: string[] = [],
    events?: IAutoMovieMixFilmSound.IEvents,
    eventPreparation?: IAutoMovieMixFilmSound.IEventPreparation,
  ): ReturnType<typeof mixFilmSound> {
    return mixFilmSound({
      sound: { lines: [dialogue], cues: [effect], speakers: [], ...patch },
      frameRate: { numerator: 24, denominator: 1 },
      totalFrames: 48,
      read: async (path: string): Promise<Uint8Array> => {
        reads.push(path);
        const bytes: Uint8Array | undefined = files.get(path);
        if (bytes === undefined) throw new Error(`no ${path}`);
        return bytes;
      },
      ...(events === undefined ? {} : { events }),
      ...(eventPreparation === undefined ? {} : { eventPreparation }),
    });
  }

  test("keeps the admitted mix and the source finding when a scheduled event is refused", async (): Promise<void> => {
    const events: IAutoMovieMixFilmSound.IEvents = { events: [knock] };
    const finding: IAutoMovieConstraintError = {
      domain: "constraint", kind: "coverage", severity: "error",
      path: '$input.shots["missing"]', value: "missing",
      expected: "A source for each played shot", reason: "The shot has no sound source",
      fix: "Supply that shot's sound source.",
    };
    const actual: Awaited<ReturnType<typeof attempt>> = await attempt({}, [], undefined,
      { success: false, value: events, errors: [finding] });
    const admitted: IAutoMovieMixFilmSound.IResult = await mix({}, [], events);
    assert.equal(actual.success, false);
    assert.equal(actual.errors[0], finding);
    assert.ok(actual.value !== null && "wav" in actual.value);
    assert.equal(actual.value.sha256, admitted.sha256);
    assert.deepEqual(actual.value.plan.events, admitted.plan.events);
  });

  /** Sum of squared PCM16 samples of both channels over frames `[from, to)` at 2000 samples a frame. */
  function energy(wav: Uint8Array, from: number, to: number): number {
    const view: DataView = new DataView(wav.buffer, wav.byteOffset + 44, wav.byteLength - 44);
    let sum: number = 0;
    for (let offset: number = from * 2000 * 4; offset < to * 2000 * 4; offset += 2) sum += view.getInt16(offset, true) ** 2;
    return sum;
  }

  test("plans the admitted line and cue and masters two seconds of stereo PCM16", async (): Promise<void> => {
    const result = await mix();
    assert.deepEqual(
      result.plan.dialogue.map((entry) => [entry.id, entry.startFrame, entry.endFrame]),
      [["l1", 0, 12]],
    );
    assert.deepEqual(result.plan.cues.map((cue) => cue.id), ["door"]);
    assert.deepEqual([result.plan.sampleRate, result.plan.channels, result.plan.totalFrames], [48_000, 2, 48]);
    assert.equal(result.lines.length, 1);
    assert.equal(result.wav.length, 44 + 96_000 * 4);
    assert.ok(result.wav.subarray(44).some((byte: number): boolean => byte !== 0));
  });

  test("plans the given events and sounds each from its frame", async (): Promise<void> => {
    const quiet = await mix();
    const knocked = await mix({}, [], { events: [knock] });
    assert.deepEqual(knocked.plan.events, [knock]);
    assert.equal(knocked.plan.propagationProfile, undefined);
    assert.deepEqual(quiet.plan.events, []);
    assert.notEqual(knocked.plan.inputFingerprint, quiet.plan.inputFingerprint);
    // Nothing else sounds between the line and the cue, so the struck door is
    // what fills frames 14 to 24 there.
    assert.ok(energy(knocked.wav, 14, 24) > 100 * (energy(quiet.wav, 14, 24) + 1));
  });

  test("reads and decodes each distinct cue asset once", async (): Promise<void> => {
    const reads: string[] = [];
    await mix({ cues: [effect, { ...effect, id: "knock", startFrame: 30, durationFrames: 12 }] }, reads);
    assert.deepEqual(reads.filter((path: string): boolean => path === "cue.wav"), ["cue.wav"]);
  });

  test("names identical inputs identically and a changed cue asset differently", async (): Promise<void> => {
    const first = await mix();
    const again = await mix();
    assert.deepEqual([again.plan.inputFingerprint, again.sha256], [first.plan.inputFingerprint, first.sha256]);
    assert.deepEqual(again.plan.cues[0]?.seed, first.plan.cues[0]?.seed);
    const other = await mix({ cues: [{ ...effect, asset: "line.wav" }] });
    assert.notEqual(other.plan.inputFingerprint, first.plan.inputFingerprint);
  });

  test("refuses a repeated cue id before reading any file", async (): Promise<void> => {
    const reads: string[] = [];
    const refused = await attempt({ cues: [effect, effect] }, reads);
    assert.equal(refused.success, false);
    assert.equal(refused.errors[0]?.reason, 'Film sound declares cue id "door" more than once.');
    assert.equal(refused.value, null);
    assert.deepEqual(reads, []);
  });
});
