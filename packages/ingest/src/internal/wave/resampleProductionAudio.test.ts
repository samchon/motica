import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { resampleProductionAudio } from "./resampleProductionAudio";

test("keeps both doubled-rate phases symmetric about an isolated impulse", (): void => {
  const source: Float32Array = new Float32Array(100);
  source[40] = 1;
  const output: Float32Array = resampleProductionAudio(source, 16000, 32000);
  assert.equal(output.length, 200);
  // The sinc and its window are both one at zero; only the cutoff gain acts.
  assert.equal(output[80], Math.fround(0.9));
  assert.equal(output[79], output[81]);
  assert.equal(output[78], output[82]);
  assert.ok(output[81]! > 0 && output[81]! < output[80]!);
  assert.equal(output[0], 0);
  source[40] = 0;
  assert.equal(output[80], Math.fround(0.9));
});

test("keeps symmetric half-sample phases where the position products exceed 2^53", (): void => {
  // 199 × (2^52 − 1) is past 2^53; doubling still places output i at i / 2.
  const from: number = 2 ** 52 - 1;
  const source: Float32Array = new Float32Array(100);
  source[40] = 1;
  const output: Float32Array = resampleProductionAudio(source, from, 2 * from);
  assert.equal(output.length, 200);
  assert.equal(output[80], Math.fround(0.9));
  assert.equal(output[79], output[81]);
  assert.equal(output[78], output[82]);
});

test("treats samples outside the source as zero at both edges", (): void => {
  // Impulses on the first and last samples: each edge sees only zeros beyond it.
  const source: Float32Array = new Float32Array(80);
  source[0] = 0.5;
  source[79] = 0.5;
  const output: Float32Array = resampleProductionAudio(source, 24_000, 48_000);
  const last: number = 2 * 79;
  assert.equal(output.length, 160);
  // An integral position takes the impulse times the 0.9 cutoff gain.
  assert.ok(nclose(output[0]!, 0.45, 2e-8));
  assert.ok(nclose(output[last]!, 0.45, 2e-8));
  // Between the two impulses the response mirrors through both phases.
  for (let index: number = 0; index <= last; ++index)
    assert.ok(nclose(output[index]!, output[last - index]!, 1e-8), `mirror at ${index}`);
  assert.ok(output[1]! > 0 && output[1]! < output[0]!);
  assert.ok(nclose(output[1]!, output[last + 1]!, 1e-8));
});

test("suppresses images above the source Nyquist frequency when doubling the rate", (): void => {
  const tone: Float32Array = Float32Array.from(
    { length: 24_000 },
    (_: unknown, index: number): number => 0.5 * Math.sin((2 * Math.PI * 10_000 * index) / 24_000),
  );
  const first: Float32Array = resampleProductionAudio(tone, 24_000, 48_000);
  const second: Float32Array = resampleProductionAudio(tone, 24_000, 48_000);
  assert.equal(first.length, 48_000);
  assert.ok(first.every((sample: number, index: number): boolean => sample === second[index]));

  // A Blackman-Harris window away from the edges, where the filter sees zeros outside.
  const size: number = 8192;
  const start: number = (first.length - size) / 2;
  const windowed: Float64Array = Float64Array.from({ length: size }, (_: unknown, n: number): number => {
    const phase: number = (2 * Math.PI * n) / (size - 1);
    return (
      first[start + n]! *
      (0.35875 - 0.48829 * Math.cos(phase) + 0.14128 * Math.cos(2 * phase) - 0.01168 * Math.cos(3 * phase))
    );
  });
  function magnitude(frequency: number): number {
    let re: number = 0;
    let im: number = 0;
    for (let n: number = 0; n < size; ++n) {
      const angle: number = (-2 * Math.PI * frequency * n) / 48_000;
      re += windowed[n]! * Math.cos(angle);
      im += windowed[n]! * Math.sin(angle);
    }
    return Math.hypot(re, im);
  }
  const bin: number = 48_000 / size;
  let peak: number = 0;
  for (let frequency: number = 9_900; frequency <= 10_100; frequency += bin / 4)
    peak = Math.max(peak, magnitude(frequency));
  let image: number = 0;
  for (let k: number = Math.ceil(12_000 / bin); k * bin < 24_000; ++k) image = Math.max(image, magnitude(k * bin));
  // The Kaiser design targets 80 dB; no component above 12 kHz comes within 60 dB of the tone.
  assert.ok(20 * Math.log10(image / peak) <= -60);
});

test("rounds a very short decimated source down to zero output frames", (): void => {
  assert.deepEqual(
    resampleProductionAudio(Float32Array.of(1), 48000, 16000),
    new Float32Array(0),
  );
});

test("keeps the shared output bit-exact when one input is extended by zero", (): void => {
  // The filter treats positions outside the source as zero, so adding a zero
  // changes the output duration without changing the sum at a shared time.
  const shortSource: Float32Array = new Float32Array(72);
  const extendedSource: Float32Array = new Float32Array(73);
  for (let i: number = 0; i < 36; ++i) {
    const value: number = Math.fround(
      Math.sin((i + 1) * 0.7) * 0.6 + (i % 3 === 0 ? -0.25 : 0.125),
    );
    shortSource[i] = value;
    extendedSource[i] = value;
  }
  const shortSnapshot: Float32Array = shortSource.slice();
  const extendedSnapshot: Float32Array = extendedSource.slice();

  const shortOut: Float32Array = resampleProductionAudio(shortSource, 24_000, 48_000);
  const extendedOut: Float32Array = resampleProductionAudio(extendedSource, 24_000, 48_000);
  assert.equal(shortOut.length, 144);
  assert.equal(extendedOut.length, 146);
  for (let i: number = 0; i < shortOut.length; ++i)
    assert.ok(
      Object.is(extendedOut[i], shortOut[i]),
      `sample ${i}: extended=${extendedOut[i]} vs short=${shortOut[i]}`,
    );

  assert.deepEqual(shortSource, shortSnapshot);
  assert.deepEqual(extendedSource, extendedSnapshot);

  // Downsampling (2:1) and fractional upsampling (44.1 -> 48 kHz) preserve interior DC gain = 1.
  const dc: Float32Array = new Float32Array(300).fill(0.5);
  const down: Float32Array = resampleProductionAudio(dc, 48_000, 24_000);
  const frac: Float32Array = resampleProductionAudio(dc, 44_100, 48_000);
  assert.equal(down.length, 150);
  assert.equal(frac.length, Math.round((300 * 48_000) / 44_100));
  assert.ok(nclose(down[75]!, 0.5, 1e-4), `down interior DC=${down[75]}`);
  assert.ok(nclose(frac[160]!, 0.5, 1e-4), `frac interior DC=${frac[160]}`);
});
