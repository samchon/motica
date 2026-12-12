import { AutoMovieEngineSound } from "@automovie/engine";
import type { IAutoMovieProductionSoundPlan } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { createDialogueReceiptFixture } from "../internal/test/engine/createDialogueReceiptFixture";
import { AutoMovieIngestAudio } from "./AutoMovieIngestAudio";

/** Decode a mono Float32 WAVE line generated at 24 kHz onto the 48 kHz mix clock. */
function decode(samples: Float32Array): Float32Array {
  return AutoMovieIngestAudio.decodeAsset({
    path: "line.wav",
    bytes: createDialogueReceiptFixture({
      line: "line",
      text: "line",
      samples,
      sampleRate: 24_000,
    }).pcm,
    sampleRate: 48_000,
  }).samples;
}

/** A 24 fps, 48 kHz stereo film holding only the dialogue line from frame 0 to `endFrame`. */
function plan(endFrame: number): IAutoMovieProductionSoundPlan {
  return {
    version: 1,
    inputFingerprint: "ingest_audio_decoded_dialogue",
    fps: 24,
    totalFrames: 72,
    sampleRate: 48_000,
    channels: 2,
    events: [],
    cues: [],
    dialogue: [
      { id: "line", text: "line", language: "en", startFrame: 0, endFrame },
    ],
  };
}

describe("AutoMovieIngestAudio.decodeAsset", () => {
  test("keeps a 24 kHz line's length and pitch on the 48 kHz clock the mixer places it on", () => {
    // Two seconds at 24 kHz are 96 000 samples at 48 kHz, which end on frame 48 at 2000 samples a frame.
    const worked: Float32Array = decode(
      Float32Array.from(
        { length: 48_000 },
        (_: unknown, index: number): number =>
          0.2 *
          Math.sin((2 * Math.PI * 300 * index) / 24_000) *
          (1 - index / 96_000),
      ),
    );
    assert.equal(worked.length, 96_000);

    // A 440 Hz tone crosses zero 880 times a second; the window edges may add or drop one crossing each.
    const sine: Float32Array = decode(
      Float32Array.from(
        { length: 24_000 },
        (_: unknown, index: number): number =>
          0.2 * Math.sin((2 * Math.PI * 440 * (index + 0.5)) / 24_000),
      ),
    );
    assert.equal(sine.length, 48_000);
    const mix = AutoMovieEngineSound.renderProductionSound({
      plan: plan(Math.ceil(sine.length / 2000)),
      dialogue: new Map([["line", sine]]),
    });
    assert.ok(mix.success, JSON.stringify(mix));
    const pitched: Float32Array = mix.value.pcm;
    let crossings: number = 0;
    for (let index: number = 1; index < 48_000; ++index)
      if (
        Math.sign(pitched[index * 2]!) !==
          Math.sign(pitched[(index - 1) * 2]!) &&
        pitched[index * 2] !== 0
      )
        ++crossings;
    assert.ok(Math.abs(crossings - 880) <= 2, `${crossings} crossings`);
  });
});
