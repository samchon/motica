import { nclose, throwsError } from "@automovie/config";
import type {
  IAutoMovieDialogueVisemeTimeline,
  IAutoMovieLoudnessIntent,
  IAutoMovieLoudnessMeter,
  IAutoMovieProductionSoundCue,
  IAutoMovieProductionSoundPlan,
  IAutoMovieProductionViseme,
  IAutoMovieRenderedProductionSound,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { joinDialogueVisemes } from "../dialogue-visemes/joinDialogueVisemes";
import { phonemesToVisemes } from "../dialogue-visemes/phonemesToVisemes";
import { deriveInteriorAcousticResponse } from "../interior-acoustics/deriveInteriorAcousticResponse";
import { createLoudnessMeter } from "../loudness-metering/createLoudnessMeter";
import { deriveSoundPropagation } from "../sound-propagation/deriveSoundPropagation";
import { namedFacts } from "../test/archetypes/namedFacts";
import { createInteriorAcousticTestInputs } from "../test/engine/audio/createInteriorAcousticTestInputs";
import { createProductionSoundAssetTestInputs } from "../test/engine/audio/createProductionSoundAssetTestInputs";
import { createSoundPropagationTestInputs } from "../test/engine/audio/createSoundPropagationTestInputs";
import { test12ValuesClose } from "../test/engine/test12ValuesClose";
import { requireProductionSoundMix as renderProductionSound } from "../test/engine/audio/requireProductionSoundMix";
import { renderProductionSound as soundOutcome } from "./renderProductionSound";

describe("renderProductionSound", (): void => {
  test("direct-path receipts and the actual native mix preserve emission, cross-cut arrival, exact unpropagated bytes and trim silence", (): void => {
    const {
      profile,
      eventPlan,
      firstAudibleFrame,
    }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const carried: ReturnType<
      typeof deriveSoundPropagation
    > = deriveSoundPropagation({
      distanceMeters: 20,
      emissionFrame: 2,
      segmentEndFrame: 3,
      fps: 10,
      totalFrames: 7,
      profile: profile(),
    });

    assert.deepEqual({
        arrival: carried.arrivalFrame,
        boundary: carried.boundary,
        gain: nclose(carried.distanceGain, 0.2),
        high: nclose(carried.highFrequencyGain!, 0.1),
      }, { arrival: 4, boundary: "carried-across-cut", gain: true, high: true }, "declared propagation keeps emission separate from cross-cut arrival");

    const zero: ReturnType<typeof deriveSoundPropagation> =
      deriveSoundPropagation({
        distanceMeters: 0,
        emissionFrame: 2,
        segmentEndFrame: 7,
        fps: 10,
        totalFrames: 7,
        profile: { ...profile(), spectral: { kind: "none" } },
      });

    assert.ok(test12ValuesClose(
        {
          arrival: zero.arrivalFrame,
          gain: zero.distanceGain,
          high: zero.highFrequencyGain,
          boundary: zero.boundary,
          unpropagatedBytes: Buffer.from(
            renderProductionSound({ plan: eventPlan(zero) })
              .pcm.buffer,
          ).equals(
            Buffer.from(
              renderProductionSound({ plan: eventPlan() })
                .pcm.buffer,
            ),
          ),
        },
        {
          arrival: 2,
          gain: 1,
          high: null,
          boundary: "inside-segment",
          unpropagatedBytes: true,
        },
      ), "zero distance is exact and an explicit no-spectral choice stays null");

    const trimmed: ReturnType<
      typeof deriveSoundPropagation
    > = deriveSoundPropagation({
      distanceMeters: 20,
      emissionFrame: 2,
      segmentEndFrame: 3,
      fps: 10,
      totalFrames: 7,
      profile: { ...profile(), segmentBoundary: "trim-at-segment" },
    });

    assert.ok(test12ValuesClose(
        {
          trim: ((): { audibleFrame: number; aligned: boolean } => {
            const rendered: ReturnType<
              typeof renderProductionSound
            > = renderProductionSound({
              plan: eventPlan(trimmed),
            });
            return {
              audibleFrame: firstAudibleFrame(rendered.pcm),
              aligned: rendered.analysis.eventAlignment[0]!.passed,
            };
          })(),
          carry: ((): {
            startsAtArrival: boolean;
            sampleFrames: number;
            expectedSeconds: number;
            aligned: boolean;
          } => {
            const rendered: ReturnType<
              typeof renderProductionSound
            > = renderProductionSound({
              plan: eventPlan(carried),
            });
            return {
              startsAtArrival: firstAudibleFrame(rendered.pcm) === 19_200,
              sampleFrames: rendered.analysis.sampleFrames,
              expectedSeconds:
                rendered.analysis.eventAlignment[0]!.expectedSeconds,
              aligned: rendered.analysis.eventAlignment[0]!.passed,
            };
          })(),
        },
        {
          trim: { audibleFrame: -1, aligned: false },
          carry: {
            startsAtArrival: true,
            sampleFrames: 33_600,
            expectedSeconds: 0.4,
            aligned: true,
          },
        },
      ), "the authored trim decision yields silence while carry starts at arrival");
  });

  test("decoded cue playback keeps asset identity, authored gain, unit-rate trims and exact film-end support on the native 48,000 Hz clock", (): void => {
    const {
      SAMPLES_PER_FRAME,
      DURATION_FRAMES,
      TOTAL_FRAMES,
      plan,
      ramp,
      at,
    }: {
      FPS: number;
      SAMPLE_RATE: number;
      SAMPLES_PER_FRAME: number;
      START_FRAME: number;
      DURATION_FRAMES: number;
      TOTAL_FRAMES: number;
      plan: (props: {
        sourceDurationFrames?: number;
        sourceOffsetFrame?: number;
        startFrame?: number;
        durationFrames?: number;
        gain?: number;
      }) => IAutoMovieProductionSoundPlan;
      ntscPlan: (props: {
        sourceDurationFrames: number;
        sourceOffsetFrame: number;
        startFrame: number;
      }) => IAutoMovieProductionSoundPlan;
      ramp: (length: number) => Float32Array;
      at: (pcm: Float32Array, offset: number) => number;
      sample: (pcm: Float32Array, index: number) => number;
    } = createProductionSoundAssetTestInputs();

    const length: number = DURATION_FRAMES * SAMPLES_PER_FRAME;

    const source: Float32Array<ArrayBufferLike> = ramp(length);

    const longSource: Float32Array<ArrayBufferLike> = ramp(length * 2);

    const gain: number = 0.5;

    const played: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: plan({ gain }),
        assets: new Map([["public/bed.wav", source]]),
      }).pcm;

    const standIn: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: plan({ gain }),
      }).pcm;

    const shorterCue: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: plan({ gain, sourceDurationFrames: DURATION_FRAMES * 2 }),
        assets: new Map([["public/bed.wav", longSource]]),
      }).pcm;

    const offsetCue: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: plan({
          gain,
          sourceDurationFrames: DURATION_FRAMES * 2,
          sourceOffsetFrame: DURATION_FRAMES,
        }),
        assets: new Map([["public/bed.wav", longSource]]),
      }).pcm;

    // Read where the ramp is steep and unambiguous rather than at its ends, so a
    // renderer reading one sample early or late writes a different number here.
    const OFFSET: number = 1_000;

    assert.ok(nclose(at(played, OFFSET), source[OFFSET]! * gain, 1e-6) &&
        // The stand-in still sounds, and sounds like something else: without both
        // halves this reads as "the mix produced a number" rather than "the mix
        // produced the asset".
        Math.abs(at(standIn, OFFSET)) > 1e-6 &&
        nclose(at(standIn, OFFSET), at(played, OFFSET), 1e-6) === false &&
        // A cue half as long as its asset reads the first half of it, not the
        // whole asset at twice the speed.
        nclose(at(shorterCue, OFFSET), longSource[OFFSET]! * gain, 1e-6) &&
        nclose(
          at(offsetCue, OFFSET),
          longSource[length + OFFSET]! * gain,
          1e-6,
        ) &&
        renderProductionSound({
          plan: plan({ startFrame: TOTAL_FRAMES - DURATION_FRAMES }),
          assets: new Map([["public/bed.wav", source]]),
        }).analysis.samplePeak > 0, "an authored cue mixes the asset it names at unit rate");
  });

  test("cue admission refuses empty, negative, source-overflow and film-overflow spans by authored identity", (): void => {
    const {
      SAMPLES_PER_FRAME,
      DURATION_FRAMES,
      TOTAL_FRAMES,
      plan,
      ramp,
    }: {
      FPS: number;
      SAMPLE_RATE: number;
      SAMPLES_PER_FRAME: number;
      START_FRAME: number;
      DURATION_FRAMES: number;
      TOTAL_FRAMES: number;
      plan: (props: {
        sourceDurationFrames?: number;
        sourceOffsetFrame?: number;
        startFrame?: number;
        durationFrames?: number;
        gain?: number;
      }) => IAutoMovieProductionSoundPlan;
      ntscPlan: (props: {
        sourceDurationFrames: number;
        sourceOffsetFrame: number;
        startFrame: number;
      }) => IAutoMovieProductionSoundPlan;
      ramp: (length: number) => Float32Array;
      at: (pcm: Float32Array, offset: number) => number;
      sample: (pcm: Float32Array, index: number) => number;
    } = createProductionSoundAssetTestInputs();

    const length: number = DURATION_FRAMES * SAMPLES_PER_FRAME;

    const source: Float32Array<ArrayBufferLike> = ramp(length);

    /**
     * Mix the isolated cue patch and require the authored cue identity and
     * whole-frame-span refusal.
     */
    function refused(
      cue: Parameters<
        (props: {
          sourceDurationFrames?: number;
          sourceOffsetFrame?: number;
          startFrame?: number;
          durationFrames?: number;
          gain?: number;
        }) => IAutoMovieProductionSoundPlan
      >[0],
      assets: Float32Array = source,
    ): boolean {
      const result = soundOutcome({
        plan: plan(cue),
        assets: new Map([["public/bed.wav", assets]]),
      });
      assert.equal(result.success, false);
      const reason: string = result.errors[0]!.reason;
      return reason.includes('cue "bed"') && reason.includes("positive whole-frame span");
    }

    assert.deepEqual(namedFacts([
        [
          "aTrimLeavingTheDeclaredSource",
          (): boolean => refused({ sourceOffsetFrame: 1 }),
        ],
        ["anEmptySpan", (): boolean => refused({ durationFrames: 0 })],
        ["anEmptySource", (): boolean => refused({ sourceDurationFrames: 0 })],
        ["aStartBeforeTheFilm", (): boolean => refused({ startFrame: -1 })],
        ["aNegativeOffset", (): boolean => refused({ sourceOffsetFrame: -1 })],
        [
          "aSpanPastTheFilm",
          (): boolean =>
            refused({ startFrame: TOTAL_FRAMES - DURATION_FRAMES + 1 }),
        ],
      ]), {
        aTrimLeavingTheDeclaredSource: true,
        anEmptySpan: true,
        anEmptySource: true,
        aStartBeforeTheFilm: true,
        aNegativeOffset: true,
        aSpanPastTheFilm: true,
      }, "a cue that contradicts its source or its film is refused by name");
  });

  test("a shorter decoded generation preserves the last reached sample within 1e-6 and leaves its adjacent unreached final tick exactly silent", (): void => {
    const {
      SAMPLES_PER_FRAME,
      DURATION_FRAMES,
      plan,
      ramp,
      at,
    }: {
      FPS: number;
      SAMPLE_RATE: number;
      SAMPLES_PER_FRAME: number;
      START_FRAME: number;
      DURATION_FRAMES: number;
      TOTAL_FRAMES: number;
      plan: (props: {
        sourceDurationFrames?: number;
        sourceOffsetFrame?: number;
        startFrame?: number;
        durationFrames?: number;
        gain?: number;
      }) => IAutoMovieProductionSoundPlan;
      ntscPlan: (props: {
        sourceDurationFrames: number;
        sourceOffsetFrame: number;
        startFrame: number;
      }) => IAutoMovieProductionSoundPlan;
      ramp: (length: number) => Float32Array;
      at: (pcm: Float32Array, offset: number) => number;
      sample: (pcm: Float32Array, index: number) => number;
    } = createProductionSoundAssetTestInputs();

    const length: number = DURATION_FRAMES * SAMPLES_PER_FRAME;

    const source: Float32Array<ArrayBufferLike> = ramp(length);

    const gain: number = 0.5;

    const shortGeneration: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: plan({ gain }),
        assets: new Map([["public/bed.wav", source.subarray(0, length - 1)]]),
      }).pcm;

    assert.ok(nclose(at(shortGeneration, length - 2), source[length - 2]! * gain, 1e-6) &&
        nclose(at(shortGeneration, length - 1), 0, 0), "the last reached sample stays within 1e-6 and the next tick is silent");
  });

  test("the 30000/1001 clock keeps independently expected 1602, 3203 and 4805 sample ticks and preserves one-sample presentation/source phase differences", (): void => {
    const {
      ntscPlan,
      ramp,
      sample,
    }: {
      FPS: number;
      SAMPLE_RATE: number;
      SAMPLES_PER_FRAME: number;
      START_FRAME: number;
      DURATION_FRAMES: number;
      TOTAL_FRAMES: number;
      plan: (props: {
        sourceDurationFrames?: number;
        sourceOffsetFrame?: number;
        startFrame?: number;
        durationFrames?: number;
        gain?: number;
      }) => IAutoMovieProductionSoundPlan;
      ntscPlan: (props: {
        sourceDurationFrames: number;
        sourceOffsetFrame: number;
        startFrame: number;
      }) => IAutoMovieProductionSoundPlan;
      ramp: (length: number) => Float32Array;
      at: (pcm: Float32Array, offset: number) => number;
      sample: (pcm: Float32Array, index: number) => number;
    } = createProductionSoundAssetTestInputs();

    // Frame ticks on the NTSC clock, from 1601.6 samples per frame rounded to
    // nearest: 0, 1602, 3203, 4805. Written out rather than computed, so the
    // expectation is the arithmetic and not the renderer's own conversion.
    const TICK_1: number = 1_602;

    const TICK_2: number = 3_203;

    const TICK_3: number = 4_805;

    const twoFrames: Float32Array<ArrayBufferLike> = ramp(TICK_2);

    const threeFrames: Float32Array<ArrayBufferLike> = ramp(TICK_3);

    const shortPresentation: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: ntscPlan({
          sourceDurationFrames: 2,
          sourceOffsetFrame: 0,
          startFrame: 1,
        }),
        assets: new Map([["public/bed.wav", twoFrames]]),
      }).pcm;

    const shortSource: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: ntscPlan({
          sourceDurationFrames: 3,
          sourceOffsetFrame: 1,
          startFrame: 0,
        }),
        assets: new Map([["public/bed.wav", threeFrames]]),
      }).pcm;

    assert.ok(nclose(sample(shortPresentation, TICK_1), twoFrames[0]!, 1e-6) &&
        nclose(
          sample(shortPresentation, TICK_2 - 1),
          twoFrames[TICK_2 - TICK_1 - 1]!,
          1e-6,
        ) &&
        nclose(sample(shortPresentation, TICK_2), 0, 0) &&
        // Film frame 0 is [0, 1602): 1602 samples. Source frame 1 is
        // [1602, 3203): 1601 samples. Presentation samples 0 through 1600 read
        // source samples 1602 through 3202; presentation sample 1601 would read
        // source sample 3203, which the trim does not include although the
        // three-frame generation does, so it is silent.
        nclose(sample(shortSource, 0), threeFrames[TICK_1]!, 1e-6) &&
        nclose(
          sample(shortSource, TICK_2 - TICK_1 - 1),
          threeFrames[TICK_2 - 1]!,
          1e-6,
        ) &&
        nclose(sample(shortSource, TICK_2 - TICK_1), 0, 0) &&
        nclose(sample(shortSource, TICK_1), 0, 0), "a rational frame clock places the trim and its film span by one tick rule");
  });

  test("only referenced decoded PCM is read; an empty generation and a Float32-overflowing mix refuse instead of claiming silence", (): void => {
    const {
      SAMPLES_PER_FRAME,
      START_FRAME,
      plan,
    }: {
      FPS: number;
      SAMPLE_RATE: number;
      SAMPLES_PER_FRAME: number;
      START_FRAME: number;
      DURATION_FRAMES: number;
      TOTAL_FRAMES: number;
      plan: (props: {
        sourceDurationFrames?: number;
        sourceOffsetFrame?: number;
        startFrame?: number;
        durationFrames?: number;
        gain?: number;
      }) => IAutoMovieProductionSoundPlan;
      ntscPlan: (props: {
        sourceDurationFrames: number;
        sourceOffsetFrame: number;
        startFrame: number;
      }) => IAutoMovieProductionSoundPlan;
      ramp: (length: number) => Float32Array;
      at: (pcm: Float32Array, offset: number) => number;
      sample: (pcm: Float32Array, index: number) => number;
    } = createProductionSoundAssetTestInputs({
      fps: 48_000,
      totalFrames: 4,
      startFrame: 0,
      durationFrames: 3,
    });

    // Scenarios:
    // 1. An unused asset entry leaves the referenced signal playable.
    // 2. A referenced empty buffer and a mix that overflows Float32 refuse.
    const withUnusedAsset: IAutoMovieRenderedProductionSound =
      renderProductionSound({
        plan: plan({}),
        assets: new Map([
          ["public/bed.wav", Float32Array.of(0.125)],
          ["unused.wav", new Float32Array(0)],
        ]),
      });
    assert.ok(nclose(withUnusedAsset.pcm[0]!, 0.125, 1e-12) &&
        nclose(withUnusedAsset.pcm[1]!, 0.125, 1e-12), "a referenced asset plays even when an unused asset is empty");

    assert.deepEqual(namedFacts([
        // An empty generation is neither a missing asset (which mixes the
        // stand-in) nor a finite one: a supplied buffer with nothing in it is
        // refused by identity rather than rendered as silence.
        [
          "anEmptySuppliedGenerationIsRefusedRatherThanSilenced",
          (): boolean =>
            throwsError(
              (): IAutoMovieRenderedProductionSound =>
                renderProductionSound({
                  plan: plan({}),
                  assets: new Map([["public/bed.wav", new Float32Array(0)]]),
                }),
              ['audio asset "public/bed.wav"', "supplied empty PCM"],
            ),
        ],
        // Finite inputs can still overflow the Float32 master: a finite
        // near-limit float at gain four lands past Float32's range at the
        // cue's first sample, and the mix refuses its own product before the
        // limiter can read a peak of Infinity as "above 0.95".
        [
          "aMixThatOverflowsTheMasterIsRefusedAtItsIndex",
          (): boolean =>
            throwsError(
              (): IAutoMovieRenderedProductionSound =>
                renderProductionSound({
                  plan: plan({ gain: 4 }),
                  assets: new Map([["public/bed.wav", Float32Array.of(3.4e38)]]),
                }),
              [
                "generated production mix",
                `index ${START_FRAME * SAMPLES_PER_FRAME * 2}`,
              ],
            ),
        ],
      ]), {
        anEmptySuppliedGenerationIsRefusedRatherThanSilenced: true,
        aMixThatOverflowsTheMasterIsRefusedAtItsIndex: true,
      }, "only referenced supplied PCM is read, and the mix stays within Float32");
  });

  test("the actual 48000 Hz renderer consumes the different-room gain at the event impulse, with no unrelated silent film span", (): void => {
    const {
      digest,
      profile,
      request,
      soundPlan,
    }: ReturnType<typeof createInteriorAcousticTestInputs> =
      createInteriorAcousticTestInputs();

    const across: ReturnType<
      typeof deriveInteriorAcousticResponse
    > = deriveInteriorAcousticResponse({
      sourceSpace: "room-a",
      listenerSpace: "room-b",
      inputRevision: digest,
      request: request(),
      profile,
    });

    if (!across.success) throw new Error("positive response unavailable");
    const dry: ReturnType<typeof renderProductionSound> =
      renderProductionSound({
        plan: soundPlan(),
      });
    const wet: ReturnType<typeof renderProductionSound> =
      renderProductionSound({
        plan: soundPlan(across),
      });
    assert.ok(dry.pcm[0]! > 0 && dry.pcm[1]! > 0 && dry.analysis.samplePeak < 0.95, "the arranged dry impulse is audible and below the master limiter");
    assert.ok(nclose(wet.pcm[0]!, dry.pcm[0]! * 0.1) &&
        nclose(wet.pcm[1]!, dry.pcm[1]! * 0.1), "the declared transmission gain reaches both native stereo samples");
    assert.deepEqual({ length: wet.pcm.length, sampleRate: wet.analysis.sampleRate }, { length: 2, sampleRate: 48_000 }, "one native sample frame carries the declared clock");
  });

  test("cue and dialogue ingress distinguish invalid empty spans from bounded decoded native PCM placed at unit rate", (): void => {
    const { eventPlan }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const zeroCuePlan: IAutoMovieProductionSoundPlan = {
      ...eventPlan(),
      fps: 48_000,
      totalFrames: 4,
      events: [],
      cues: [
        {
          id: "zero",
          asset: "assets/zero.wav",
          startFrame: 0,
          durationFrames: 0,
          sourceOffsetFrame: 0,
          sourceDurationFrames: 0,
          gain: 1,
          fadeInFrames: 0,
          fadeOutFrames: 0,
          bus: "ambience",
          seed: 1,
        },
      ],
    };

    const oneSampleDialoguePlan: IAutoMovieProductionSoundPlan = {
      ...eventPlan(),
      fps: 48_000,
      totalFrames: 2,
      events: [],
      dialogue: [
        {
          id: "one-sample",
          text: "a",
          language: "en",
          startFrame: 0,
          endFrame: 1,
        },
      ],
    };

    const refused = soundOutcome({ plan: zeroCuePlan });
    assert.equal(refused.success, false);
    assert.match(refused.errors[0]!.reason, /cue "zero".*positive whole-frame span/u);
    assert.deepEqual({
        // A cue with no frames has no sample to mix and no source to read: the
        // builder refuses it when lowering the edit, and the mix refuses the
        // same contradiction rather than rendering it as silence.
        zeroCueRefused: !refused.success,
      }, {
        zeroCueRefused: true,
      }, "an empty cue span is refused before mixing");

    const decodedCuePlan: IAutoMovieProductionSoundPlan = {
      ...zeroCuePlan,
      cues: [
        {
          ...zeroCuePlan.cues[0]!,
          durationFrames: 1,
          sourceDurationFrames: 1,
        },
      ],
    };

    const decodedCue: ReturnType<
      typeof renderProductionSound
    > = renderProductionSound({
      plan: decodedCuePlan,
      assets: new Map([
        [decodedCuePlan.cues[0]!.asset, Float32Array.from([1e-6])],
      ]),
    });

    const resampledDialoguePlan: IAutoMovieProductionSoundPlan = {
      ...eventPlan(),
      fps: 48,
      totalFrames: 4,
      events: [],
      dialogue: [
        {
          id: "resampled",
          text: "ab",
          language: "en",
          startFrame: 0,
          endFrame: 4,
        },
      ],
    };

    const resampledDialogue: ReturnType<
      typeof renderProductionSound
    > = renderProductionSound({
      plan: resampledDialoguePlan,
      // Half the four-frame span: 2000 samples of a 1 kHz tone at 0.07 peak,
      // near the −23 LUFS dialogue target, so levelling accepts it.
      dialogue: new Map([
        [
          "resampled",
          Float32Array.from(
            { length: 2000 },
            (_: unknown, index: number): number =>
              0.07 * Math.sin((2 * Math.PI * 1000 * index) / 48_000),
          ),
        ],
      ]),
    });

    assert.deepEqual({
        decodedFirstSample: nclose(decodedCue.pcm[0]!, 1e-6, 1e-12),
        decodedPastEndIsSilent: nclose(decodedCue.pcm[2]!, 0, 0),
        subGateLoudness: decodedCue.analysis.integratedLoudness,
        emptyDialogueIsRefused: throwsError(
          (): ReturnType<typeof renderProductionSound> =>
            renderProductionSound({
              plan: oneSampleDialoguePlan,
              dialogue: new Map([["one-sample", new Float32Array()]]),
            }),
          ['dialogue line "one-sample"', "empty PCM"],
        ),
        resampledDialogueAudible: resampledDialogue.pcm.some(
          (sample: number): boolean => sample !== 0,
        ),
      }, {
        decodedFirstSample: true,
        decodedPastEndIsSilent: true,
        subGateLoudness: null,
        emptyDialogueIsRefused: true,
        resampledDialogueAudible: true,
      }, "decoded generation extents, absolute loudness gate and unit-rate dialogue placement remain explicit");

    const emptyFilm: IAutoMovieProductionSoundPlan = {
      ...eventPlan(),
      fps: 48_000,
      totalFrames: 0,
      events: [],
    };
    assert.ok(throwsError(
        (): ReturnType<typeof renderProductionSound> =>
          renderProductionSound({ plan: emptyFilm }),
        ["generated production mix", "empty PCM"],
      ), "a film yielding no native samples cannot claim a valid mix");
    const oneFrame: ReturnType<
      typeof renderProductionSound
    > = renderProductionSound({
      plan: { ...emptyFilm, totalFrames: 1 },
    });
    assert.ok(test12ValuesClose(
        {
          samples: Array.from(oneFrame.pcm),
          sampleRate: oneFrame.analysis.sampleRate,
          peak: oneFrame.analysis.samplePeak,
        },
        { samples: [0, 0], sampleRate: 48_000, peak: 0 },
      ), "the adjacent one-sample native clock remains supported");
  });

  test("the mixer levels each dialogue line to the dialogue target from its loudness as placed", (): void => {
    const rate: IAutoMovieProductionSoundPlan["sampleRate"] = 48_000;
    function tone(seconds: number, lufsAsPlaced: number): Float32Array {
      return Float32Array.from(
        { length: Math.round(seconds * rate) },
        (_: unknown, index: number): number =>
          10 ** (lufsAsPlaced / 20) *
          Math.sin((2 * Math.PI * 1000 * index) / rate),
      );
    }
    function plan(samples: number): IAutoMovieProductionSoundPlan {
      return {
        version: 1,
        inputFingerprint: "test_engine_sound_dialogue_levelling",
        fps: 24,
        totalFrames: Math.ceil((samples / rate) * 24) + 1,
        sampleRate: rate,
        channels: 2,
        events: [],
        cues: [],
        dialogue: [
          {
            id: "line",
            text: "line",
            language: "en",
            startFrame: 0,
            endFrame: Math.ceil((samples / rate) * 24) + 1,
          },
        ],
      };
    }
    function mix(
      line: Float32Array,
      loudness?: Parameters<
        typeof renderProductionSound
      >[0]["loudness"],
    ): IAutoMovieRenderedProductionSound {
      return renderProductionSound({
        plan: plan(line.length),
        dialogue: new Map([["line", line]]),
        ...(loudness === undefined ? {} : { loudness }),
      });
    }
    function placedLoudness(pcm: Float32Array): number | null {
      const meter: IAutoMovieLoudnessMeter =
        createLoudnessMeter(2);
      meter.push(pcm);
      return meter.measure().integratedLufs;
    }

    const quiet: IAutoMovieRenderedProductionSound = mix(tone(3, -31));
    const quietLevelled: number | null = placedLoudness(quiet.pcm);
    assert.ok(quiet.loudness.lines.length === 1 &&
        nclose(quiet.loudness.lines[0]!.measuredLufs, -31, 0.02) &&
        nclose(quiet.loudness.lines[0]!.gainDb, 8, 0.02) &&
        quietLevelled !== null &&
        nclose(quietLevelled, -23, 0.02) &&
        quiet.loudness.source === "ebu-r128-default" &&
        quiet.loudness.dialogueLufs === -23, "a line placed at −31.0 LUFS gets +8.0 dB and lands on −23 LUFS");

    assert.ok(throwsError(() => mix(tone(3, -41)), ['"line"', "-41.0", "18.0"]), "a line placed at −41.0 LUFS needs +18.0 dB and is refused");

    const mono: Float32Array = tone(3, -34 + 10 * Math.log10(2));
    const monoMeter: IAutoMovieLoudnessMeter =
      createLoudnessMeter(1);
    monoMeter.push(mono);
    const monoLufs: number | null = monoMeter.measure().integratedLufs;
    const dual: IAutoMovieRenderedProductionSound = mix(mono);
    assert.ok(monoLufs !== null &&
        nclose(monoLufs, -34, 0.02) &&
        nclose(dual.loudness.lines[0]!.measuredLufs, -30.99, 0.02) &&
        nclose(dual.loudness.lines[0]!.gainDb, 7.99, 0.02), "a −34.0 LUFS mono line reads −30.99 LUFS as placed and gets +7.99 dB");

    const short: IAutoMovieRenderedProductionSound = mix(tone(0.2, -27));
    assert.ok(nclose(short.loudness.lines[0]!.measuredLufs, -27.15, 0.05) &&
        nclose(
          short.loudness.lines[0]!.gainDb,
          -23 - short.loudness.lines[0]!.measuredLufs,
          1e-9,
        ), "a 200 ms line is one block and is levelled");

    const intent: IAutoMovieLoudnessIntent = {
      integratedLufs: -24,
      toleranceLu: 1,
      maximumTruePeakDbtp: -2,
      dialogueLufs: -27,
    };
    const declared: IAutoMovieRenderedProductionSound = mix(tone(3, -31), intent);
    assert.ok(declared.loudness.source === "declared" &&
        declared.loudness.dialogueLufs === -27 &&
        nclose(declared.loudness.lines[0]!.gainDb, 4, 0.02) &&
        declared.loudness.ceilingDbtp === -3, "a declared dialogue target levels lines and is reported as declared");
    // Scenarios:
    // 1. Default and declared targets still produce their requested gains.
    // 2. A negative tolerance refuses before mixing.
    assert.ok(throwsError(
        (): IAutoMovieRenderedProductionSound =>
          renderProductionSound({
            plan: { ...plan(1), dialogue: [] },
            loudness: { ...intent, toleranceLu: -1 },
          }),
        ["loudness intent's toleranceLu", "nonnegative"],
      ), "loudness intent refuses a negative toleranceLu");
  });

  test("a dialogue line plays at its own length and pitch, and its span drives captions, ducking and visemes", (): void => {
    function plan(
      dialogueEnd: number,
      extra: Partial<IAutoMovieProductionSoundPlan> = {},
    ): IAutoMovieProductionSoundPlan {
      return {
        version: 1,
        inputFingerprint: "test_engine_sound_dialogue_own_length",
        fps: 24,
        totalFrames: 72,
        sampleRate: 48_000,
        channels: 2,
        events: [],
        cues: [],
        dialogue: [
          {
            id: "line",
            text: "line",
            language: "en",
            startFrame: 0,
            endFrame: dialogueEnd,
          },
        ],
        ...extra,
      };
    }

    // The worked line: two seconds of a decaying tone on the native 48 kHz clock.
    const worked: Float32Array = Float32Array.from(
      { length: 96_000 },
      (_: unknown, index: number): number =>
        0.2 *
        Math.sin((2 * Math.PI * 300 * index) / 48_000) *
        (1 - index / 96_000),
    );
    // 24 fps at 48 kHz is 2000 samples a frame.
    const end: number = Math.ceil(worked.length / 2000);
    assert.ok(worked.length === 96_000 && end === 48, "the worked line spans 96 000 samples and ends on frame 48");

    const master: Float32Array = renderProductionSound({
      plan: plan(end),
      dialogue: new Map([["line", worked]]),
    }).pcm;
    const gain: number = master[48_000 * 2]! / worked[48_000]!;
    function envelope(index: number): number {
      return Math.min(1, index / 240, (96_000 - index) / 240);
    }
    assert.ok(gain > 0 &&
        worked.every(
          (x: number, index: number): boolean =>
            nclose(master[index * 2]!, x * gain * envelope(index), 1e-6) &&
            master[index * 2] === master[index * 2 + 1],
        ) &&
        master.subarray(96_000 * 2).every((x: number): boolean => x === 0), "the line plays at unit rate, so at its own length and pitch, from its start tick");

    // Ducking releases after the speech span, not after the caption.
    const music: Float32Array = new Float32Array(144_000).fill(0.05);
    const ducked: Float32Array = renderProductionSound({
      plan: plan(48, {
        scoreDucking: { gain: 0.25, attackFrames: 2, releaseFrames: 6 },
        cues: [
          {
            id: "score",
            asset: "music",
            startFrame: 0,
            durationFrames: 72,
            sourceOffsetFrame: 0,
            sourceDurationFrames: 72,
            gain: 1,
            fadeInFrames: 0,
            fadeOutFrames: 0,
            bus: "music",
            seed: 1,
          },
        ],
      }),
      dialogue: new Map([["line", worked]]),
      assets: new Map([["music", music]]),
    }).pcm;
    const full: number = ducked[70 * 2000 * 2]!;
    assert.ok(full > 0 &&
        ducked[51 * 2000 * 2]! < full * 0.9 &&
        nclose(ducked[54 * 2000 * 2]!, full, 1e-7) &&
        nclose(ducked[60 * 2000 * 2]!, full, 1e-7), "music returns to full gain by the end of the release after frame 48");

    const visemes: IAutoMovieProductionViseme[] =
      phonemesToVisemes({
        chunks: [{ phonemes: "a", startSample: 24_000, endSample: 48_000 }],
      });
    const mouthTimeline: IAutoMovieDialogueVisemeTimeline | null =
      joinDialogueVisemes({
        line: {
          id: "line",
          text: "line",
          language: "en",
          speaker: "ann",
          startFrame: 0,
          endFrame: 48,
        },
        bindings: [{ speaker: "ann", actor: "ann" }],
        visemes,
        sourceSampleRate: 24_000,
        fps: 24,
      }).timeline;
    assert.ok(mouthTimeline !== null &&
        mouthTimeline.ranges.length === 1 &&
        mouthTimeline.ranges[0]!.startFrame === 24 &&
        mouthTimeline.ranges[0]!.endFrame === 48, "a chunk maps to frames at the line's real rate");
  });

  test("spectral absorption reduces the first contact transient and a full-buffer adjacent-sample proxy at 48000 Hz", (): void => {
    const {
      profile,
      eventPlan,
      firstAudibleFrame,
      adjacentEnergy,
    }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const zero: ReturnType<typeof deriveSoundPropagation> =
      deriveSoundPropagation({
        distanceMeters: 0,
        emissionFrame: 2,
        segmentEndFrame: 7,
        fps: 10,
        totalFrames: 7,
        profile: { ...profile(), spectral: { kind: "none" } },
      });

    const unfiltered: ReturnType<
      typeof renderProductionSound
    > = renderProductionSound({
      plan: eventPlan({ ...zero, highFrequencyGain: 1 }),
    });

    const absorbed: ReturnType<
      typeof renderProductionSound
    > = renderProductionSound({
      plan: eventPlan({ ...zero, highFrequencyGain: 0.05 }),
    });

    const first: number = firstAudibleFrame(unfiltered.pcm) * 2;

    assert.deepEqual({
        firstTransientFalls: absorbed.pcm[first]! < unfiltered.pcm[first]!,
        adjacentEnergyFalls:
          adjacentEnergy(absorbed.pcm) < adjacentEnergy(unfiltered.pcm),
      }, { firstTransientFalls: true, adjacentEnergyFalls: true }, "declared spectral absorption filters the complete event including its transient");
  });

  test("a one-sample presentation keeps missing dialogue silent, refuses a line that fits its span but that its edge fade silences, and refuses one that does not fit, and refuses a phoneme that falls past its line", (): void => {
    const { eventPlan }: ReturnType<typeof createSoundPropagationTestInputs> =
      createSoundPropagationTestInputs();

    const oneSampleDialoguePlan: IAutoMovieProductionSoundPlan = {
      ...eventPlan(),
      fps: 48_000,
      totalFrames: 2,
      events: [],
      dialogue: [
        {
          id: "one-sample",
          text: "a",
          language: "en",
          startFrame: 0,
          endFrame: 1,
        },
      ],
    };

    const visemeOverflow: ReturnType<
      typeof phonemesToVisemes
    > = phonemesToVisemes({
      chunks: [
        { phonemes: "a", startSample: 0, endSample: 1 },
        { phonemes: "b", startSample: 100, endSample: 101 },
      ],
    });
    const longerLine = soundOutcome({
      plan: oneSampleDialoguePlan,
      dialogue: new Map([["one-sample", Float32Array.from([0.25, 0.5])]]),
    });
    assert.equal(longerLine.success, false);
    assert.match(longerLine.errors[0]!.reason, /has 2 samples/u);

    assert.deepEqual({
        missingDialogueSilent: nclose(
          renderProductionSound({
            plan: oneSampleDialoguePlan,
          }).analysis.samplePeak,
          0,
          0,
        ),
        // The 240-sample edge fade is zero on a one-sample line's only sample,
        // so levelling finds nothing over the absolute gate and refuses it.
        oneSampleLineRefused: throwsError(
          () =>
            renderProductionSound({
              plan: oneSampleDialoguePlan,
              dialogue: new Map([["one-sample", Float32Array.from([0.25])]]),
            }),
          ['"one-sample"', "absolute gate"],
        ),
        longerLineRefused: !longerLine.success,
        latePhonemeRefused: throwsError(
          () =>
            joinDialogueVisemes({
              line: {
                ...oneSampleDialoguePlan.dialogue[0]!,
                speaker: "a",
                endFrame: 2,
              },
              bindings: [{ speaker: "a", actor: "a" }],
              visemes: visemeOverflow,
              sourceSampleRate: 48_000,
              fps: 48_000,
            }),
          "outside or overlaps",
        ),
      }, {
        missingDialogueSilent: true,
        oneSampleLineRefused: true,
        longerLineRefused: true,
        latePhonemeRefused: true,
      }, "one-sample dialogue and late phonemes remain bounded");
  });

  test("replays cue PCM at the correct clock and source phase", (): void => {
    const plan: IAutoMovieProductionSoundPlan = {
      version: 1,
      inputFingerprint: "sha256:replay",
      fps: 1000,
      totalFrames: 120,
      sampleRate: 48_000,
      channels: 2,
      events: [],
      dialogue: [],
      cues: [
        {
          id: "music",
          asset: "public/music.json",
          bus: "music",
          seed: 7,
          sourceDurationFrames: 100,
          sourceOffsetFrame: 0,
          startFrame: 20,
          durationFrames: 80,
          gain: 0.25,
          fadeInFrames: 0,
          fadeOutFrames: 0,
        },
      ],
    };
    const original: IAutoMovieProductionSoundPlan = structuredClone(plan);
    const first: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan,
      }).pcm;
    const second: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan,
      }).pcm;
    assert.equal(
      Buffer.from(first.buffer).equals(Buffer.from(second.buffer)),
      true,
      "byte-identical replay",
    );
    assert.deepEqual(
      {
        fingerprint: plan.inputFingerprint,
        events: plan.events,
        dialogue: plan.dialogue,
        frameRate: plan.frameRate,
        cues: plan.cues.map(
          (
            cue: IAutoMovieProductionSoundPlan["cues"][number],
          ): { id: string; asset: string; bus: string } => ({
            id: cue.id,
            asset: cue.asset,
            bus: cue.bus,
          }),
        ),
      },
      {
        fingerprint: original.inputFingerprint,
        events: original.events,
        dialogue: original.dialogue,
        frameRate: original.frameRate,
        cues: original.cues.map(
          (
            cue: IAutoMovieProductionSoundPlan["cues"][number],
          ): { id: string; asset: string; bus: string } => ({
            id: cue.id,
            asset: cue.asset,
            bus: cue.bus,
          }),
        ),
      },
      "input metadata is immutable",
    );
    assert.equal(
      plan.version === original.version &&
        plan.channels === original.channels &&
        nclose(plan.fps, original.fps, 0) &&
        plan.totalFrames === original.totalFrames &&
        plan.sampleRate === original.sampleRate &&
        plan.cues.length === original.cues.length &&
        plan.cues.every(
          (
            cue: IAutoMovieProductionSoundPlan["cues"][number],
            index: number,
          ): boolean => {
            const expected:
              | IAutoMovieProductionSoundPlan["cues"][number]
              | undefined = original.cues[index];
            return (
              expected !== undefined &&
              cue.seed === expected.seed &&
              cue.sourceDurationFrames === expected.sourceDurationFrames &&
              cue.sourceOffsetFrame === expected.sourceOffsetFrame &&
              cue.startFrame === expected.startFrame &&
              cue.durationFrames === expected.durationFrames &&
              nclose(cue.gain, expected.gain, 0) &&
              cue.fadeInFrames === expected.fadeInFrames &&
              cue.fadeOutFrames === expected.fadeOutFrames
            );
          },
        ),
      true,
      "input numeric operands are immutable",
    );
    const shifted: Float32Array<ArrayBufferLike> =
      renderProductionSound({
        plan: { ...plan, cues: [{ ...plan.cues[0], sourceOffsetFrame: 20 }] },
      }).pcm;
    assert.equal(
      !Buffer.from(first.buffer).equals(Buffer.from(shifted.buffer)),
      true,
      "source clock changes the waveform",
    );
    assert.deepEqual(first.length, 5760 * 2, "120ms interleaved stereo");
    assert.deepEqual(
      shifted.length,
      first.length,
      "source shift keeps film duration",
    );
    for (const pcm of [first, shifted]) {
      assert.equal(
        pcm.subarray(0, 960 * 2).every((v: number): boolean => nclose(v, 0, 0)),
        true,
        "20ms leading silence",
      );
      assert.equal(
        pcm
          .subarray(960 * 2, 4800 * 2)
          .some((v: number): boolean => !nclose(v, 0, 0)),
        true,
        "the cue is audible",
      );
    }
  });

  test("ducks the score during adopted dialogue placement", (): void => {
    const bed: IAutoMovieProductionSoundCue = {
      id: "bed",
      asset: "music.wav",
      startFrame: 0,
      durationFrames: 12,
      sourceOffsetFrame: 0,
      sourceDurationFrames: 12,
      gain: 1,
      fadeInFrames: 0,
      fadeOutFrames: 0,
      bus: "music",
      seed: 1,
    };
    const dry: IAutoMovieProductionSoundPlan = {
      version: 1,
      inputFingerprint: "test",
      fps: 24,
      totalFrames: 12,
      sampleRate: 48_000,
      channels: 2,
      events: [],
      cues: [
        bed,
        { ...bed, id: "room", asset: "room.wav", bus: "ambience", seed: 2 },
      ],
      dialogue: [
        { id: "a", text: "a", language: "en", startFrame: 2, endFrame: 4 },
        { id: "b", text: "b", language: "en", startFrame: 3, endFrame: 5 },
        { id: "c", text: "c", language: "en", startFrame: 9, endFrame: 10 },
      ],
    };
    const policy: NonNullable<IAutoMovieProductionSoundPlan["scoreDucking"]> = {
      gain: 0.25,
      attackFrames: 1,
      releaseFrames: 2,
    };
    const ducked: IAutoMovieProductionSoundPlan = {
      ...dry,
      scoreDucking: policy,
    };
    const assets: ReadonlyMap<string, Float32Array> = new Map([
      ["music.wav", new Float32Array(24_000).fill(0.25)],
      ["room.wav", new Float32Array(24_000).fill(0.125)],
    ]);
    // Each adopted line is a 1000-sample 1 kHz tone at 0.07 peak, near the
    // −23 LUFS dialogue target, so levelling accepts it. The beds are read with
    // the speech removed: the same plan and lines mixed over silent beds are
    // subtracted, leaving the music and ambience the ducking shapes.
    const tone: Float32Array = Float32Array.from(
      { length: 1_000 },
      (_: unknown, index: number): number =>
        0.07 * Math.sin((2 * Math.PI * 1_000 * index) / 48_000),
    );
    const dialogue: ReadonlyMap<string, Float32Array> = new Map([
      ["a", tone],
      ["b", tone],
    ]);
    const silentBeds: ReadonlyMap<string, Float32Array> = new Map(
      [...assets].map(
        ([asset, samples]: [string, Float32Array]): [string, Float32Array] => [
          asset,
          new Float32Array(samples.length),
        ],
      ),
    );
    function mix(
      plan: IAutoMovieProductionSoundPlan,
      lines: ReadonlyMap<string, Float32Array> = dialogue,
    ): Float32Array {
      const full: Float32Array = renderProductionSound({
        plan,
        assets,
        dialogue: lines,
      }).pcm;
      const speech: Float32Array = renderProductionSound({
        plan,
        assets: silentBeds,
        dialogue: lines,
      }).pcm;
      return full.map(
        (value: number, index: number): number => value - speech[index]!,
      );
    }
    const actual: Float32Array = mix(ducked);
    const dryPcm: Float32Array = mix(dry);
    const expected: ReadonlyArray<readonly [number, number]> = [
      [2_000, 0.375],
      [3_000, 0.28125],
      [4_000, 0.1875],
      [7_000, 0.1875],
      [10_000, 0.1875],
      [12_000, 0.28125],
      [14_000, 0.375],
      [18_000, 0.375],
    ];
    assert.equal(
      (() =>
        expected.every(
          ([sample, value]: readonly [number, number]): boolean =>
            nclose(actual[sample * 2]!, value, 1e-6) &&
            nclose(actual[sample * 2 + 1]!, value, 1e-6) &&
            nclose(dryPcm[sample * 2]!, 0.375, 1e-6),
        ))(),
      true,
      "adopted dialogue attenuates music only, including the strongest overlapping ramp",
    );

    const ntsc: IAutoMovieProductionSoundPlan = {
      ...ducked,
      fps: 30_000 / 1_001,
      frameRate: { numerator: 30_000, denominator: 1_001 },
    };
    const singleLine: ReadonlyMap<string, Float32Array> = new Map([["a", tone]]);
    // At 48 kHz the exact frame period is 1,601.6 samples. Rounding the
    // absolute anchors gives 1,602 to 3,203 and 6,406 to 9,610.
    const ntscPcm: Float32Array = mix(ntsc, singleLine);
    assert.equal(
      ((): boolean =>
        nclose(ntscPcm[1_602 * 2]!, 0.375, 1e-6) &&
        nclose(ntscPcm[1_603 * 2]!, 0.375 - 0.1875 / 1_601, 1e-6) &&
        nclose(ntscPcm[9_609 * 2]!, 0.375 - 0.1875 / 3_204, 1e-6) &&
        nclose(ntscPcm[9_610 * 2]!, 0.375, 1e-6))(),
      true,
      "NTSC ramps start and end at the rounded absolute frame boundaries",
    );

    const edgePlan: IAutoMovieProductionSoundPlan = {
      ...ducked,
      scoreDucking: { ...policy, attackFrames: 2 },
      dialogue: [
        { ...ducked.dialogue[0]!, startFrame: 1, endFrame: 2 },
        { ...ducked.dialogue[1]!, startFrame: 10, endFrame: 11 },
      ],
    };
    const clipped: Float32Array = mix(edgePlan);
    const longRamp: Float32Array = mix(
      {
        ...edgePlan,
        scoreDucking: {
          gain: 0.25,
          attackFrames: Number.MAX_SAFE_INTEGER,
          releaseFrames: Number.MAX_SAFE_INTEGER,
        },
      },
      singleLine,
    );
    assert.equal(
      ((): boolean =>
        nclose(clipped[0]!, 0.28125, 1e-6) &&
        nclose(clipped[23_000 * 2]!, 0.234375, 1e-6) &&
        nclose(longRamp[0]!, 0.1875, 1e-6) &&
        nclose(longRamp[23_999 * 2]!, 0.1875, 1e-6))(),
      true,
      "film clipping keeps ramp phase and even long virtual anchors stay admissible",
    );

    const invalid: Array<
      NonNullable<IAutoMovieProductionSoundPlan["scoreDucking"]>
    > = [
      { ...policy, gain: 1.25 },
      { ...policy, releaseFrames: -1 },
    ];
    assert.equal(
      (() =>
        invalid.every(
          (
            scoreDucking: NonNullable<
              IAutoMovieProductionSoundPlan["scoreDucking"]
            >,
          ): boolean =>
            throwsError(
              (): Float32Array => mix({ ...dry, scoreDucking }),
              ["score ducking"],
            ),
        ))(),
      true,
      "malformed score policy is refused before mixing",
    );
  });
});
