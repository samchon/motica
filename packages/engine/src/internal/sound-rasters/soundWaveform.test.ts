import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieProductionSoundPlan,
  IAutoMovieProductionSoundRaster,
  IAutoMovieRenderedProductionSound,
} from "@automovie/interface";

import { namedFacts } from "../test/archetypes/namedFacts";
import { createSoundPropagationTestInputs } from "../test/engine/audio/createSoundPropagationTestInputs";
import { productionSoundCompiled } from "../test/engine/productionSoundCompiled";
import { productionSoundContract } from "../test/engine/productionSoundContract";
import { productionSoundRefused } from "../test/engine/productionSoundRefused";
import { lowerFilmSoundEvents } from "../sound-planning/lowerFilmSoundEvents";
import { requireProductionSoundMix as renderProductionSound } from "../test/engine/audio/requireProductionSoundMix";
import { soundSpectrogram } from "./soundSpectrogram";
import { soundWaveform } from "./soundWaveform";

describe("soundWaveform", (): void => {
  test("actual mixed PCM becomes opaque evidence rasters with bounded drawable rows", (): void => {
    const source: IAutoMovieCompiledShotSource = productionSoundCompiled();
    // A three-second film whose first two seconds play the sound shot.
    const film = { fps: 20, totalFrames: 60 };
    const lowered: ReturnType<typeof lowerFilmSoundEvents> = lowerFilmSoundEvents({
      ...film,
      film: "film",
      entries: [{ entry: 0, shot: "sound-shot", start: 0, played: 2, offset: 0 }],
      shots: new Map([
        ["sound-shot", { contract: productionSoundContract(), compiled: source }],
      ]),
    });
    assert.ok(lowered.success);
    const plan: IAutoMovieProductionSoundPlan = {
      ...createSoundPropagationTestInputs().planOf(film, lowered.value),
      dialogue: [
        {
          id: "line",
          text: "Advance.",
          language: "en-US",
          speaker: "captain",
          startFrame: 52,
          endFrame: 60,
        },
      ],
    };
    const mixed: IAutoMovieRenderedProductionSound =
      renderProductionSound({
        plan,
        // A 0.3 s 220 Hz line at 0.1 peak inside its 0.4 s window.
        dialogue: new Map([
          [
            "line",
            Float32Array.from(
              { length: 14_400 },
              (_: unknown, index: number): number =>
                0.1 * Math.sin((2 * Math.PI * 220 * index) / 48_000),
            ),
          ],
        ]),
      });
    const waveform: IAutoMovieProductionSoundRaster =
      soundWaveform(mixed.pcm, 32, 16);
    const spectrogram: IAutoMovieProductionSoundRaster =
      soundSpectrogram(mixed.pcm, 8, 8);
    assert.deepEqual(namedFacts([
        ["waveformRgba", (): boolean => waveform.rgba.length === 32 * 16 * 4],
        ["spectrogramRgba", (): boolean => spectrogram.rgba.length === 8 * 8 * 4],
        [
          "waveformRgbaValue",
          (): boolean =>
            waveform.rgba.every(
              (value: number, index: number): boolean =>
                index % 4 !== 3 || value === 255,
            ),
        ],
        [
          "spectrogramRgbaValue",
          (): boolean =>
            spectrogram.rgba.every(
              (value: number, index: number): boolean =>
                index % 4 !== 3 || value === 255,
            ),
        ],
      ]), {
        waveformRgba: true,
        spectrogramRgba: true,
        waveformRgbaValue: true,
        spectrogramRgbaValue: true,
      }, "waveform and spectrogram expose sized opaque RGBA rasters");
    assert.deepEqual(namedFacts([
        [
          "refusedProductionSoundWaveformFirst",
          (): boolean =>
            productionSoundRefused(
              (): IAutoMovieProductionSoundRaster =>
                soundWaveform(mixed.pcm, 0, 10),
              "positive integers",
            ),
        ],
        [
          "refusedProductionSoundWaveformNew",
          (): boolean =>
            productionSoundRefused(
              (): IAutoMovieProductionSoundRaster =>
                soundWaveform(new Float32Array(1), 10, 10),
              "interleaved stereo",
            ),
        ],
        [
          "refusedProductionSoundSpectrogramNew",
          (): boolean =>
            productionSoundRefused(
              (): IAutoMovieProductionSoundRaster =>
                soundSpectrogram(
                  new Float32Array(1),
                  10,
                  10,
                ),
              "interleaved stereo",
            ),
        ],
      ]), {
        refusedProductionSoundWaveformFirst: true,
        refusedProductionSoundWaveformNew: true,
        refusedProductionSoundSpectrogramNew: true,
      }, "sound rasters reject malformed dimensions and PCM");
    const silentColumn: IAutoMovieProductionSoundRaster =
      soundWaveform(new Float32Array(), 1, 8);
    // Scenarios:
    // 1. Both drawers reject non-integer viewport dimensions.
    // 2. A viewport whose packed RGBA count is unsafe refuses before allocation.
    for (const [name, raster] of [
      ["waveform", soundWaveform],
      ["spectrogram", soundSpectrogram],
    ] as const) {
      for (const size of [2.5, Number.POSITIVE_INFINITY])
        assert.ok(productionSoundRefused(
            () => raster(mixed.pcm, size, 3),
            "positive integers",
          ), `${name} refuses dimension ${String(size)}`);
      assert.ok(productionSoundRefused(
          () => raster(mixed.pcm, Number.MAX_SAFE_INTEGER, 2),
          "safe RGBA byte count",
        ), `${name} refuses dimensions without a safe RGBA span`);
    }
    const painted: Uint8Array<ArrayBufferLike> = silentColumn.rgba.subarray(
      4 * 4,
      4 * 4 + 3,
    );
    const background: Uint8Array<ArrayBufferLike> = silentColumn.rgba.subarray(
      0,
      3,
    );
    assert.ok(painted.some(
        (value: number, index: number): boolean => value !== background[index],
      ), "silence has a contrasting centreline");
    for (const height of [1, 2, 3]) {
      const tiny: IAutoMovieProductionSoundRaster =
        soundWaveform(Float32Array.from([2, 2]), 1, height);
      const centre: number = Math.floor(height / 2) * 4;
      assert.ok(tiny.rgba[centre + 3] === 255 &&
          tiny.rgba
            .subarray(centre, centre + 3)
            .every(
              (value: number, index: number): boolean => value === painted[index],
            ), `height ${height} has a drawable centre row`);
    }
    const saturated: IAutoMovieProductionSoundRaster =
      soundWaveform(Float32Array.from([3e38, 3e38]), 1, 8);
    for (let row: number = 0; row < 8; ++row)
      assert.ok(saturated.rgba[row * 4 + 3] === 255 &&
          saturated.rgba
            .subarray(row * 4, row * 4 + 3)
            .every(
              (value: number, index: number): boolean => value === painted[index],
            ), `large finite peak clips to viewport row ${row}`);
    assert.deepEqual(soundWaveform(new Float32Array(), 1, 1).rgba[3], 255, "empty waveform is opaque silence");
    assert.deepEqual([...soundSpectrogram(new Float32Array(), 1, 1).rgba], [0, 0, 180, 255], "empty spectrum is opaque silence");
    const impulses: Float32Array = new Float32Array(257 * 2);
    impulses[0] = 1;
    impulses[128 * 2 + 1] = 1;
    // Column centers 0, 85 and 171 put the impulses at taps 128, (43, 171),
    // and 85 respectively. The middle-column phase separation is pi times
    // the bin index. Its even rows (96, 64, 32) add and its odd row (1) subtracts.
    const evenRow: number[] = [
      69, 184, 113, 255, 68, 184, 113, 255, 62, 179, 116, 255,
    ];
    const oddRow: number[] = [
      69, 184, 113, 255, 53, 172, 121, 255, 62, 179, 116, 255,
    ];
    assert.deepEqual([...soundSpectrogram(impulses, 3, 4).rgba], [...evenRow, ...evenRow, ...evenRow, ...oddRow], "spectral raster preserves the signed phase between two stereo impulses");
  });
});
