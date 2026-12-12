import type { IAutoMovieDecodedProductionAudioAsset } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";
import { decodeWaveAudio } from "./decodeWaveAudio";

test("scales signed PCM extrema and averages the two channels", (): void => {
  const bytes: Uint8Array = stereoWave();
  const decoded: IAutoMovieDecodedProductionAudioAsset = decodeWaveAudio({
    bytes,
    path: "pair.wav",
    sampleRate: 8000,
  });
  assert.deepEqual(
    decoded.samples,
    Float32Array.of(-0.5, -1 / 65536, 32767 / 32768),
  );
  assert.deepEqual(decoded.processing, {
    kind: "downmix",
    outputChannels: 1,
    outputSampleRate: 8000,
    matrix: [[0.5, 0.5]],
  });
  assert.equal(decoded.sourceFrames, 3);
  assert.equal(decoded.durationSeconds, 3 / 8000);
  bytes.fill(0);
  assert.equal(decoded.samples[0], -0.5);
});

test("refuses inconsistent RIFF and per-frame extents at their own fields", (): void => {
  const bytes: Uint8Array = stereoWave();
  const view: DataView = new DataView(bytes.buffer);
  view.setUint32(4, bytes.length - 7, true);
  assert.throws(
    () => decodeWaveAudio({ bytes, path: "pair.wav", sampleRate: 8000 }),
    /pair\.wav.*\[riff-size\]/u,
  );
  view.setUint32(4, bytes.length - 8, true);
  view.setUint16(32, 2, true);
  assert.throws(
    () => decodeWaveAudio({ bytes, path: "pair.wav", sampleRate: 8000 }),
    /pair\.wav.*\[block-align\]/u,
  );
});

test("refuses a chunk past the end of the file with the pad byte it counts", (): void => {
  const bytes: Uint8Array = stereoWave().slice(0, 55);
  const view: DataView = new DataView(bytes.buffer);
  view.setUint32(4, bytes.length - 8, true);
  view.setUint32(40, 11, true);
  assert.throws(
    () => decodeWaveAudio({ bytes, path: "pair.wav", sampleRate: 8000 }),
    /pair\.wav" \[chunk-extent\] is a truncated RIFF\/WAVE container: its "data" chunk declares 11 bytes and a pad byte, but the file ends 11 bytes after the chunk header\.$/u,
  );
});

function stereoWave(): Uint8Array {
  const samples: readonly number[] = [-32768, 0, -32768, 32767, 32767, 32767];
  const bytes: Uint8Array = new Uint8Array(44 + samples.length * 2);
  const encoder: TextEncoder = new TextEncoder();
  bytes.set(encoder.encode("RIFF"), 0);
  bytes.set(encoder.encode("WAVEfmt "), 8);
  bytes.set(encoder.encode("data"), 36);
  const view: DataView = new DataView(bytes.buffer);
  view.setUint32(4, bytes.length - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, samples.length * 2, true);
  for (let index: number = 0; index < samples.length; ++index)
    view.setInt16(44 + index * 2, samples[index]!, true);
  return bytes;
}
