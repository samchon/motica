import assert from "node:assert/strict";
import { nclose, throwsError, vclose } from "@automovie/config";
import type { AutoMovieAcousticMaterial, AutoMovieHumanoidBone, IAutoMovieCompiledFormation, IAutoMovieCompiledShotSource, IAutoMovieFootfall, IAutoMovieFootPlant, IAutoMovieFormationMotion, IAutoMovieLowerFilmSoundEvents, IAutoMovieMixFilmSound, IAutoMovieModel, IAutoMoviePinStanceTargets, IAutoMovieProductionRoomTone, IAutoMovieProductionSoundCue, IAutoMovieProductionSoundEvent, IAutoMovieProductionSoundPlan, IAutoMovieProductionViseme, IAutoMovieRenderedProductionSound, IAutoMovieResolvedBone, IAutoMovieResolvedBones, IAutoMovieShotContract, IAutoMovieShotEventContract, IAutoMovieSurface, IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";
import { requireProductionSoundMix } from "../internal/test/engine/audio/requireProductionSoundMix";
import { productionSoundCompiled } from "../internal/test/engine/productionSoundCompiled";
import { shotContractFixture } from "../internal/test/engine/shotContractFixture";
import { AutoMovieEngineBoneIndex } from "../kinematics/AutoMovieEngineBoneIndex";
import { AutoMovieEngineMotionPlanting } from "../motion/AutoMovieEngineMotionPlanting";
import { AutoMovieEnginePopulationRuntime } from "../populationRuntime/AutoMovieEnginePopulationRuntime";
import { AutoMovieEngineSound } from "./AutoMovieEngineSound";

/**
 * Average Hann-windowed 8192-point periodograms and sum their power in each
 * base-two octave band from f/√2 to f√2.
 */
function octaveEnergies(
  samples: Float64Array,
  rate: number,
  centres: readonly number[],
): number[] {
  const size: number = 8192;
  const power: Float64Array = new Float64Array(size / 2);
  for (let start: number = 0; start + size <= samples.length; start += size) {
    const re: Float64Array = new Float64Array(size);
    const im: Float64Array = new Float64Array(size);
    for (let index: number = 0; index < size; ++index)
      re[index] =
        samples[start + index]! *
        (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (size - 1)));
    fft(re, im);
    for (let bin: number = 1; bin < size / 2; ++bin)
      power[bin] += re[bin]! * re[bin]! + im[bin]! * im[bin]!;
  }
  return centres.map((hz: number): number => {
    let sum: number = 0;
    for (let bin: number = 1; bin < size / 2; ++bin) {
      const f: number = (bin * rate) / size;
      if (f >= hz / Math.SQRT2 && f < hz * Math.SQRT2) sum += power[bin]!;
    }
    return sum;
  });
}

/** In-place iterative radix-2 Cooley–Tukey FFT. */
function fft(re: Float64Array, im: Float64Array): void {
  const n: number = re.length;
  for (let i: number = 1, j: number = 0; i < n; ++i) {
    let bit: number = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let length: number = 2; length <= n; length <<= 1) {
    const angle: number = (-2 * Math.PI) / length;
    for (let i: number = 0; i < n; i += length)
      for (let k: number = 0; k < length / 2; ++k) {
        const wr: number = Math.cos(angle * k);
        const wi: number = Math.sin(angle * k);
        const xr: number =
          re[i + k + length / 2]! * wr - im[i + k + length / 2]! * wi;
        const xi: number =
          re[i + k + length / 2]! * wi + im[i + k + length / 2]! * wr;
        re[i + k + length / 2] = re[i + k]! - xr;
        im[i + k + length / 2] = im[i + k]! - xi;
        re[i + k] += xr;
        im[i + k] += xi;
      }
  }
}

describe("AutoMovieEngineSound", (): void => {
  /**
   * Room-tone beds are seeded, continuous noise floors at an authored level and
   * spectral tilt.
   *
   * Scenarios:
   *
   * 1. The same plan gives identical samples twice, and a different seed gives
   *    different samples.
   * 2. A bed's measured RMS away from its fades is within 0.5 dB of its authored −50
   *    dBFS.
   * 3. The octave-band energy slope between 125 Hz and 8 kHz is within 1 dB per
   *    octave of the authored tilt, for −4.5 and +1.5 dB per octave.
   * 4. Two beds that meet on one frame crossfade with no sample step larger than the
   *    largest step inside either bed, and the mix is never silent across the
   *    boundary.
   * 5. Overlapping beds are refused by name.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Equal and changed seeds exercise replay and variation. RMS, spectral slope and crossfade measure the room tone, while overlapping beds are refused.
   * @evidence contracts/development/testing.md#behavioral-verification Mixes plans whose only sources are beds through `renderProductionSound` and measures the output: RMS, an averaged-periodogram octave spectrum and sample steps. A generator that ignores the tilt, misses the level, restarts at the boundary or cuts without a crossfade fails one of the checks.
   * @evidence contracts/development/testing.md#independent-expectations The level and tilt are the authored values; the spectrum is measured by a radix-2 FFT with a Hann window and IEC 61260-1 base-two octave band edges f/√2 to f√2, independent of the generator's filter bank; the step bound is the requirement of #4056.
   */
  test("Room-tone beds are seeded, continuous noise floors at an authored level and spectral tilt", (): void => {
    const rate: IAutoMovieProductionSoundPlan["sampleRate"] = 48_000;
    function plan(
      roomTone: IAutoMovieProductionRoomTone[],
    ): IAutoMovieProductionSoundPlan {
      return {
        version: 1,
        inputFingerprint: "test_engine_sound_room_tone",
        fps: 24,
        totalFrames: 24 * 12,
        sampleRate: rate,
        channels: 2,
        events: [],
        cues: [],
        dialogue: [],
        roomTone,
      };
    }
    function bed(
      id: string,
      startFrame: number,
      endFrame: number,
      levelDbfs: number,
      tiltDbPerOctave: number,
      seed: number,
    ): IAutoMovieProductionRoomTone {
      return {
        id,
        startFrame,
        endFrame,
        levelDbfs,
        tiltDbPerOctave,
        seed,
      };
    }
    function left(pcm: Float32Array): Float64Array {
      return Float64Array.from(
        { length: pcm.length / 2 },
        (_: unknown, index: number) => pcm[index * 2]!,
      );
    }

    // 1. Determinism.
    const joined: IAutoMovieProductionSoundPlan = plan([
      bed("a", 0, 144, -50, -3, 7),
      bed("b", 144, 288, -44, -6, 11),
    ]);
    const first: Float32Array = requireProductionSoundMix({
      plan: joined,
    }).pcm;
    const second: Float32Array = requireProductionSoundMix({
      plan: joined,
    }).pcm;
    const reseeded: Float32Array = requireProductionSoundMix({
      plan: plan([bed("a", 0, 144, -50, -3, 8), bed("b", 144, 288, -44, -6, 11)]),
    }).pcm;
    assert.ok(first.every((x: number, index: number): boolean => x === second[index]) &&
        first.some((x: number, index: number): boolean => x !== reseeded[index]), "the same seed gives identical samples and another seed does not");

    // 2. Level, away from the fade-in and the crossfade.
    const a: Float64Array = left(first).subarray(rate, 5 * rate);
    const rms: number = Math.sqrt(
      a.reduce((sum: number, x: number): number => sum + x * x, 0) / a.length,
    );
    assert.ok(Math.abs(20 * Math.log10(rms) + 50) <= 0.5, "the bed's RMS is within 0.5 dB of −50 dBFS");

    // 3. Tilt.
    function slope(tilt: number): number {
      const samples: Float64Array = left(
        requireProductionSoundMix({
          plan: plan([bed("tilt", 0, 288, -40, tilt, 3)]),
        }).pcm,
      ).subarray(rate / 2, 11.5 * rate);
      const centres: number[] = [125, 250, 500, 1000, 2000, 4000, 8000];
      const energy: number[] = octaveEnergies(samples, rate, centres);
      const xs: number[] = centres.map((hz: number): number =>
        Math.log2(hz / 1000),
      );
      const ys: number[] = energy.map((e: number): number => 10 * Math.log10(e));
      const mx: number =
        xs.reduce((s: number, x: number): number => s + x, 0) / xs.length;
      const my: number =
        ys.reduce((s: number, y: number): number => s + y, 0) / ys.length;
      let num: number = 0;
      let den: number = 0;
      xs.forEach((x: number, index: number): void => {
        num += (x - mx) * (ys[index]! - my);
        den += (x - mx) * (x - mx);
      });
      return num / den;
    }
    const dark: number = slope(-4.5);
    const bright: number = slope(1.5);
    assert.ok(Math.abs(dark + 4.5) <= 1 && Math.abs(bright - 1.5) <= 1, "octave-band energy follows the authored tilt within 1 dB per octave");

    // 4. The crossfade at frame 144 (6 s).
    const signal: Float64Array = left(first);
    function largestStep(from: number, to: number): number {
      let largest: number = 0;
      for (let index: number = from + 1; index < to; ++index)
        largest = Math.max(
          largest,
          Math.abs(signal[index]! - signal[index - 1]!),
        );
      return largest;
    }
    const boundary: number = 6 * rate;
    const fade: number = 0.05 * rate;
    let quietest: number = Infinity;
    for (
      let index: number = boundary - fade;
      index < boundary + fade;
      index += 480
    ) {
      let energy: number = 0;
      for (let k: number = 0; k < 480; ++k) energy += signal[index + k]! ** 2;
      quietest = Math.min(quietest, Math.sqrt(energy / 480));
    }
    // "Never silent" is the delivery silence check's own amplitude, 0.001 (−60
    // dBFS): a 10 ms window of a bed tilted toward its low octaves swings below
    // its mean level, so the floor is silence, not a share of the level.
    const SILENCE: number = 0.001;
    assert.ok(largestStep(boundary - fade - 1, boundary + fade) <=
        Math.max(
          largestStep(rate, boundary - fade),
          largestStep(boundary + fade, 11 * rate),
        ) && quietest > SILENCE, "the crossfade steps no further than either bed and keeps a floor");

    // 5. Overlap.
    assert.ok(throwsError(
        () =>
          requireProductionSoundMix({
            plan: plan([
              bed("a", 0, 150, -50, -3, 7),
              bed("b", 144, 288, -44, -6, 11),
            ]),
          }),
        ['Room tone "b"', "nonoverlapping"],
      ), "overlapping beds are refused");
  });

  /**
   * Cues are placed at their start frame, trimmed by their source offset,
   * summed by gain and cut at their duration, and a fade-in ramps linearly
   * from silence.
   *
   * At 24 fps and 48 kHz a frame is 2000 samples. Both cues start at frame 2
   * (sample 4000), last 2 frames (to sample 8000) and read their source from
   * frame 1 (sample 2000). The source's samples carry a ramp, so a wrong trim
   * shows as a mismatch.
   *
   * Scenarios:
   *
   * 1. Cues of gain 1 and 0.5 leave samples 0-3999 silent, make samples 4000 + k
   *    equal one common positive mix gain times 1.5 x source[2000 + k] in both
   *    channels, and stop at sample 8000.
   * 2. A one-frame fade-in is silent at sample 4000, at half gain at sample 5000
   *    and at full gain by sample 7999.
   */
  test("places, trims, sums, cuts and fades sound cues", (): void => {
    const source: Float32Array = Float32Array.from(
      { length: 8000 },
      (_: unknown, index: number): number =>
        0.05 * Math.sin((2 * Math.PI * 440 * index) / 48_000) +
        0.01 * (index / 8000),
    );
    function cue(
      id: string,
      gain: number,
      fadeInFrames: number,
    ): IAutoMovieProductionSoundCue {
      return {
        id,
        asset: "tone",
        startFrame: 2,
        durationFrames: 2,
        sourceOffsetFrame: 1,
        sourceDurationFrames: 4,
        gain,
        fadeInFrames,
        fadeOutFrames: 0,
        bus: "effects",
        seed: 1,
      };
    }
    function mix(cues: IAutoMovieProductionSoundCue[]): Float32Array {
      return requireProductionSoundMix({
        plan: {
          version: 1,
          inputFingerprint: "sound-cue-mix",
          fps: 24,
          totalFrames: 24,
          sampleRate: 48_000,
          channels: 2,
          events: [],
          cues,
          dialogue: [],
        },
        assets: new Map([["tone", source]]),
      }).pcm;
    }

    const summed: Float32Array = mix([cue("a", 1, 0), cue("b", 0.5, 0)]);
    const gain: number = summed[4000 * 2]! / (1.5 * source[2000]!);
    assert.ok(
      summed.slice(0, 4000 * 2).every((x: number): boolean => x === 0) &&
        gain > 0 &&
        [0, 1, 999, 3999].every(
          (k: number): boolean =>
            nclose(
              summed[(4000 + k) * 2]!,
              gain * 1.5 * source[2000 + k]!,
              1e-5,
            ) && summed[(4000 + k) * 2] === summed[(4000 + k) * 2 + 1],
        ) &&
        summed[8000 * 2] === 0,
      "cue placement, trim and sum",
    );

    const faded: Float32Array = mix([cue("a", 1, 1)]);
    const fadedGain: number = faded[6000 * 2]! / source[4000]!;
    assert.ok(
      faded[4000 * 2] === 0 &&
        nclose(faded[5000 * 2]!, fadedGain * 0.5 * source[3000]!, 1e-5) &&
        nclose(faded[7999 * 2]!, fadedGain * source[5999]!, 1e-5),
      "a one-frame fade-in starts at silence",
    );
  });

  test("caption phonemes become mouth targets in equal shares of their chunk", (): void => {
    const visemes: IAutoMovieProductionViseme[] =
      AutoMovieEngineSound.phonemesToVisemes({
        chunks: [{ phonemes: "a ɪ u ɛ o h", startSample: 0, endSample: 600 }],
      });
    assert.deepEqual(visemes.map(
        (item: IAutoMovieProductionViseme): [string, number, number] => [
          item.viseme,
          item.startSample,
          item.endSample,
        ],
      ), [
        ["aa", 0, 100],
        ["I", 100, 200],
        ["U", 200, 300],
        ["E", 300, 400],
        ["O", 400, 500],
        ["sil", 500, 600],
      ], "a chunk's phonemes map to MPEG-4 vowels and silence in equal shares");
    assert.deepEqual(AutoMovieEngineSound.phonemesToVisemes({
        chunks: [{ phonemes: " ", startSample: 0, endSample: 20 }],
      }), [], "a chunk of only whitespace adds no phoneme");
    const chunkTimed: IAutoMovieProductionViseme[] =
      AutoMovieEngineSound.phonemesToVisemes({
        chunks: [
          { phonemes: "a", startSample: 0, endSample: 100 },
          { phonemes: "iueo", startSample: 100, endSample: 1_000 },
        ],
      });
    assert.ok(chunkTimed[0]?.endSample === 100 &&
        chunkTimed.every(
          (item: IAutoMovieProductionViseme, index: number): boolean =>
            index === 0 ||
            item.startSample === chunkTimed[index - 1]!.endSample,
        ) &&
        chunkTimed
          .map((item: IAutoMovieProductionViseme): string => item.phoneme)
          .join("") === "aiueo", "chunk sample clocks preserve timing and no phoneme token is discarded");
  });
});

describe("AutoMovieEngineSound production density", (): void => {
  const digest: string =
    "sha256:0000000000000000000000000000000000000000000000000000000000000000";

  /** Construct the authored identity-oriented emitter placement. */
  function transform(
    x: number,
    y: number,
    z: number,
  ): {
    translation: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number; w: number };
    scale: { x: number; y: number; z: number };
  } {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * Two units share a footprint and differ only in member count.
   *
   * A `line` places slot `s` at `x = (s - (files - 1)/2) * lateral`, `z = 0`, so
   * a one-rank line is centered on its anchor and reaches `((files - 1)/2) *
   * lateral` to either side. Picking `4 x 2.65625` and `256 x 0.03125` makes both
   * reaches exactly `3.984375` m, and every value here is a dyadic rational, so
   * the two boxes are bit-identical rather than nearly so. That is the whole
   * point of the fixture: centroid, distance, spread and attenuation are held
   * fixed, and `memberCount` is the only thing left that can move the level.
   */
  function unit(
    id: string,
    count: number,
    lateral: number,
  ): IAutoMovieCompiledFormation {
    return AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
      formation: {
        id,
        model: `${id}-model`,
        count,
        layout: {
          kind: "line",
          ranks: 1,
          files: count,
          spacing: { lateral, depth: 1 },
        },
        anchor: { x: 0, y: 0, z: -30 },
        facingDeg: 0,
        seed: 1,
        capabilities: [],
        heroOverrides: [],
      },
    });
  }

  const SMALL_COUNT: number = 4;

  const LARGE_COUNT: number = 256;

  const CROWD_COUNT: number = 100;

  /** Half the shared footprint: `(4 - 1)/2 * 2.65625 = (256 - 1)/2 * 0.03125`. */
  const HALF_WIDTH: number = 3.984375;

  /**
   * Declare the three original event subjects; unrelated shot fields remain
   * unused by this planner test.
   */
  function contract(): IAutoMovieShotContract {
    return shotContractFixture(
      "density-shot",
      [
        { id: "small", subjects: ["small-unit"] },
        { id: "large", subjects: ["large-unit"] },
        { id: "mixed", subjects: ["hero", "crowd"] },
      ].map(
        (
          event: { id: string; subjects: string[] },
          index: number,
        ): IAutoMovieShotEventContract => ({
          ...event,
          // One kind throughout, and the one whose procedural voice is a pure tone:
          // `arrival` mixes `sin(2*pi*(58 + 42*n)*t)` with no seeded noise in it, so
          // two events compared at the same offset differ by their level factors and
          // by nothing else. A noisy kind would make the same comparison a
          // measurement of the seed.
          kind: "arrival",
          window: { from: index * 1.25, to: index * 1.25 + 0.5 },
          predicates: [],
        }),
      ),
    );
  }

  /**
   * Build the original equal-footprint formations and one hero/crowd group
   * consumed by the sound planner.
   */
  function compiled(): IAutoMovieCompiledShotSource {
    return {
      eventSamples: [
        { id: "small", time: 0.25 },
        { id: "large", time: 1.5 },
        { id: "mixed", time: 2.5 },
      ],
      scene: {
        id: "scene",
        name: null,
        nodes: [
          {
            // Off the crowd's own line in both axes. Sharing its depth would let
            // weighting by member, by subject, or neither put the
            // emitter at the crowd's `z`, and the depth fact would hold without
            // measuring anything.
            id: "hero",
            model: "hero-model",
            transform: transform(20, 0, -10),
            motion: null,
            pose: null,
          },
        ],
        cameras: [
          {
            id: "camera",
            transform: transform(0, 1, 0),
            fovY: 50,
            near: 0.1,
            far: 200,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
        lights: [],
      },
      motions: [],
      formationMotions: [],
      formationSlotMotions: [],
      effectCues: [],
      shot: {
        id: "density-shot",
        name: null,
        scene: "scene",
        duration: 3,
        camera: "camera",
        cameraMotion: null,
        performances: [],
        objectMotions: [],
      },
      models: [],
      formations: [
        unit("small-unit", SMALL_COUNT, 2.65625),
        unit("large-unit", LARGE_COUNT, 0.03125),
      ],
      instanceSets: [
        AutoMovieEnginePopulationRuntime.materializeCompiledInstanceSet({
          instanceSet: {
            id: "crowd",
            model: "crowd-model",
            count: CROWD_COUNT,
            // One row, so every slot shares the anchor's depth and the set's
            // centroid is the anchor itself: a grid centers its columns on the
            // anchor but grows its rows toward +z, and a crowd whose centroid sat
            // half a grid downrange would make the weighting check below measure
            // the layout instead of the weighting.
            layout: {
              kind: "grid",
              rows: 1,
              columns: CROWD_COUNT,
              spacing: { x: 1, z: 1 },
            },
            anchor: { x: 0, y: 0, z: -30 },
            facingDeg: 0,
            seed: 1,
            variation: {
              scale: { min: 1, max: 1 },
              palette: ["#ffffff"],
              traits: [],
            },
          },
          world: { routes: [] },
        }),
      ],
      effects: [],
    } satisfies IAutoMovieCompiledShotSource;
  }

  /**
   * Lower the density shot, played whole by a three-second film, into a plan
   * on the film's clock with no cue or line.
   */
  function lowered(): IAutoMovieProductionSoundPlan {
    const film: IAutoMovieLowerFilmSoundEvents.IProps = {
      film: "film",
      fps: 20,
      totalFrames: 60,
      entries: [
        { entry: 0, shot: "density-shot", start: 0, played: 3, offset: 0 },
      ],
      shots: new Map([
        ["density-shot", { contract: contract(), compiled: compiled() }],
      ]),
    };
    return {
      version: 1,
      inputFingerprint: digest,
      fps: film.fps,
      totalFrames: film.totalFrames,
      sampleRate: 48_000,
      channels: 2,
      ...AutoMovieEngineSound.lowerFilmSoundEvents(film),
      cues: [],
      dialogue: [],
    };
  }

  /**
   * Read the required planned event by its authored id; a missing event fails the
   * owning assertions.
   */
  function eventOf(
    plan: IAutoMovieProductionSoundPlan,
    id: string,
  ): IAutoMovieProductionSoundEvent {
    return plan.events.find(
      (event: IAutoMovieProductionSoundEvent): boolean => event.event === id,
    )!;
  }

  /** Absolute amplitude of one mixed stereo frame, independent of its pan. */
  function amplitudeAt(pcm: Float32Array, frame: number): number {
    return Math.hypot(pcm[frame * 2]!, pcm[frame * 2 + 1]!);
  }

  /**
   * Count scaling and the adopted uniform-box spread model affect planned and
   * mixed sound.
   *
   * Before this, a subject that was a unit contributed exactly one emitter no
   * matter its member count, level was a fixed constant times distance
   * attenuation, and several subjects were averaged into one arithmetic centroid.
   * Three people and a hundred thousand were therefore acoustically identical,
   * and an event naming one hero plus the army behind him emitted from the empty
   * midpoint between them.
   *
   * The planner adopts square-root member scaling and a uniform-box variance for
   * each compiled bound. The parallel-axis formula gives the listener-distance
   * term for that approximation; it does not measure discrete member variance or
   * empirical acoustics.
   *
   * Scenarios (listener at (0, 1, 0), both units centered on (0, 0, -30)):
   *
   * 1. `memberCount` is the unit's real count, and `densityGain` is exactly its
   *    square root, for a node (one, no size), a formation, and an instance set.
   * 2. A unit has a size: `spreadRadiusMeters` is the RMS radius of the uniform box
   *    the compiled bounds describe, and `attenuation` is taken at
   *    `hypot(distance, spread)`, not at the centroid alone, which is strictly
   *    less than the centroid-only gain the mixer used to apply.
   * 3. The controlled pair: two units in the same footprint at the same distance,
   *    64x apart in count, have an 8x planned gain within 1e-12 and PCM amplitude
   *    ratio within 1e-4, the square-root count model with Float32 mix rounding.
   * 4. Several subjects combine by member count, not by subject count: one figure
   *    standing 20 m across and 20 m in front of a hundred-strong crowd emits
   *    from `(20/101, -3010/101)`. The subject-count mean `(10, -20)` would place
   *    it roughly ten metres from that weighted centre on either axis.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios state the adopted box and count model, the controlled count ratio, and the separately derived emitter centroid.
   * @evidence contracts/development/testing.md#behavioral-verification The test passes authored formations, instances and a node through planning. It observes count, spread, attenuation and emitter position, then mixes controlled events and compares their actual sample levels.
   * @evidence contracts/development/testing.md#independent-expectations Equal placement and footprint cancel distance in the controlled pair. Sixty-four times the source count gives eight times the model's amplitude. Uniform-box variance supplies the RMS term, and weighting a hero at (20, -10) and 100 members at (0, -30) gives x = 20/101 and z = -3010/101.
   */
  test("count scaling and the adopted uniform-box spread model affect planned and mixed sound", (): void => {
    const plan: IAutoMovieProductionSoundPlan = lowered();
    const small: IAutoMovieProductionSoundEvent = eventOf(plan, "small");
    const large: IAutoMovieProductionSoundEvent = eventOf(plan, "large");
    const mixed: IAutoMovieProductionSoundEvent = eventOf(plan, "mixed");

    // 1. every event counts its real members and gains by their square root.
    assert.ok(small.memberCount === SMALL_COUNT &&
        large.memberCount === LARGE_COUNT &&
        mixed.memberCount === CROWD_COUNT + 1 &&
        plan.events.every((event: IAutoMovieProductionSoundEvent): boolean =>
          nclose(event.densityGain, Math.sqrt(event.memberCount), 1e-12),
        ), "member counts are the units' own, and density gain is their square root");

    // 2. a unit has a size, and the size is what the listener is really far from.
    const boxRadius: number = HALF_WIDTH / Math.sqrt(3);
    assert.ok(nclose(small.spreadRadiusMeters, boxRadius, 1e-9) &&
        nclose(large.spreadRadiusMeters, boxRadius, 1e-9) &&
        plan.events.every((event: IAutoMovieProductionSoundEvent): boolean =>
          nclose(
            event.attenuation,
            1 /
              (1 +
                0.08 *
                  (event.distanceMeters * event.distanceMeters +
                    event.spreadRadiusMeters * event.spreadRadiusMeters)),
            1e-12,
          ),
        ) &&
        small.attenuation <
          1 / (1 + 0.08 * small.distanceMeters * small.distanceMeters), "spread is the box's RMS radius and attenuation is taken at the RMS distance");

    // 3. the controlled pair: same footprint, same distance, 64x the members.
    const rendered: IAutoMovieRenderedProductionSound =
      requireProductionSoundMix({
        plan,
      });
    /**
     * Read stereo amplitude at the independently chosen offset after the planned
     * event frame.
     */
    function sampleOf(frame: number): number {
      return amplitudeAt(
        rendered.pcm,
        Math.round((frame / plan.fps) * plan.sampleRate) + 1_000,
      );
    }
    const smallSample: number = sampleOf(small.frame);
    const largeSample: number = sampleOf(large.frame);
    assert.ok(nclose(small.distanceMeters, large.distanceMeters) &&
        nclose(small.attenuation, large.attenuation) &&
        nclose(large.densityGain / small.densityGain, 8, 1e-12) &&
        smallSample > 0 &&
        largeSample > 0 &&
        nclose(largeSample / smallSample, 8, 1e-4), "sixty-four times the members gives the expected eightfold planned and PCM levels");

    // 4. subjects combine by member count, not by subject count.
    assert.ok(nclose(mixed.emitter.x, 20 / 101, 1e-9) &&
        mixed.emitter.x < 1 &&
        // (1 x -10 + 100 x -30) / 101. Weighting by subject instead would put it
        // at -20, ten metres of empty ground in front of the crowd.
        nclose(mixed.emitter.z, -3_010 / 101, 1e-9), "a hero beside a crowd emits from the crowd, not from the midpoint");
  });
});

describe("AutoMovieEngineSound production spread", (): void => {
  const digest: string =
    "sha256:0000000000000000000000000000000000000000000000000000000000000000";

  /** Construct the authored identity-oriented emitter placement. */
  function transform(
    x: number,
    y: number,
    z: number,
  ): {
    translation: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number; w: number };
    scale: { x: number; y: number; z: number };
  } {
    return {
      translation: { x, y, z },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /** Where the listener stands, and where the far mass and the lone source are. */
  const LISTENER: { x: number; y: number; z: number } = { x: 0, y: 1, z: 0 };

  const FAR_Z: number = -30;

  const LONE_X: number = 24;

  /** The far mass: one rank of five at four-metre intervals, so it reaches 8 m. */
  const CROWD_COUNT: number = 5;

  const CROWD_INTERVAL: number = 4;

  const CROWD_REACH: number = ((CROWD_COUNT - 1) / 2) * CROWD_INTERVAL;

  /**
   * The near mass has tightly packed members at z = -2; the listener is one metre
   * above its anchor.
   */
  const NEAR_COUNT: number = 400;

  const NEAR_INTERVAL: number = 0.02;

  const NEAR_REACH: number = ((NEAR_COUNT - 1) / 2) * NEAR_INTERVAL;

  const NEAR_Z: number = -2;

  /** How far the cue closes the far mass's own intervals, and over how long. */
  const CLOSED: number = 0.5;

  const CUE_END: number = 2;

  /** One rank of `count` members on a stated line, as the builder materializes it. */
  function unit(props: {
    id: string;
    count: number;
    interval: number;
    z: number;
  }): IAutoMovieCompiledFormation {
    return AutoMovieEnginePopulationRuntime.materializeCompiledFormation({
      formation: {
        id: props.id,
        model: `${props.id}-model`,
        count: props.count,
        layout: {
          kind: "line",
          ranks: 1,
          files: props.count,
          spacing: { lateral: props.interval, depth: 1 },
        },
        anchor: { x: 0, y: 0, z: props.z },
        facingDeg: 0,
        seed: 1,
        capabilities: [],
        heroOverrides: [],
      },
    });
  }

  /**
   * The far mass closes its own intervals to half of themselves.
   *
   * Translation stays at zero throughout, and the anchor is the unit's own
   * centroid, so nothing about where the mass is heard from moves: the cue
   * changes how large it is and nothing else, which is what leaves the spread as
   * the only quantity a case below can be reading.
   */
  const CLOSE_RANKS: IAutoMovieFormationMotion[] = [
    {
      id: "close-ranks",
      formation: "crowd",
      action: "hold",
      start: 0,
      end: CUE_END,
      from: {
        translation: { x: 0, y: 0, z: 0 },
        facingOffsetDeg: 0,
        spacingScale: { lateral: 1, depth: 1 },
      },
      to: {
        translation: { x: 0, y: 0, z: 0 },
        facingOffsetDeg: 0,
        spacingScale: { lateral: CLOSED, depth: 1 },
      },
      easing: "linear",
    },
  ];

  /**
   * Declare the original rest, closed, mixed and near event subjects for this
   * planner test.
   */
  function contract(): IAutoMovieShotContract {
    return shotContractFixture(
      "spread-shot",
      [
        { id: "rest", subjects: ["crowd"] },
        { id: "closed", subjects: ["crowd"] },
        { id: "mixed", subjects: ["lone", "crowd"] },
        { id: "near", subjects: ["near-crowd"] },
      ].map(
        (event: {
          id: string;
          subjects: string[];
        }): IAutoMovieShotEventContract => ({
          ...event,
          // One kind throughout, and the one whose procedural voice carries no
          // seeded noise, so two events compared at the same offset differ by their
          // level factors and by nothing else.
          kind: "arrival",
          window: { from: 0, to: 4 },
          predicates: [],
        }),
      ),
    );
  }

  /**
   * Build the original crowd, lone emitter and spacing-only cue inputs consumed
   * by the planner.
   */
  function compiled(): IAutoMovieCompiledShotSource {
    return {
      eventSamples: [
        { id: "rest", time: 0 },
        { id: "mixed", time: 0 },
        { id: "closed", time: CUE_END },
        { id: "near", time: 3 },
      ],
      scene: {
        id: "scene",
        name: null,
        nodes: [
          {
            id: "lone",
            model: "lone-model",
            transform: transform(LONE_X, 0, FAR_Z),
            motion: null,
            pose: null,
          },
        ],
        cameras: [
          {
            id: "camera",
            transform: transform(LISTENER.x, LISTENER.y, LISTENER.z),
            fovY: 50,
            near: 0.1,
            far: 200,
            depthPrecision: { minimumDepthBits: 24, maximumStepMeters: 100 },
          },
        ],
        lights: [],
      },
      motions: [],
      formationMotions: CLOSE_RANKS,
      formationSlotMotions: [],
      effectCues: [],
      shot: {
        id: "spread-shot",
        name: null,
        scene: "scene",
        duration: 4,
        camera: "camera",
        cameraMotion: null,
        performances: [],
        objectMotions: [],
      },
      models: [],
      formations: [
        unit({
          id: "crowd",
          count: CROWD_COUNT,
          interval: CROWD_INTERVAL,
          z: FAR_Z,
        }),
        unit({
          id: "near-crowd",
          count: NEAR_COUNT,
          interval: NEAR_INTERVAL,
          z: NEAR_Z,
        }),
      ],
      instanceSets: [],
      effects: [],
    } satisfies IAutoMovieCompiledShotSource;
  }

  /**
   * Lower the spread shot, played whole by a four-second film, into a plan on
   * the film's clock with no cue or line.
   */
  function lowered(): IAutoMovieProductionSoundPlan {
    const film: IAutoMovieLowerFilmSoundEvents.IProps = {
      film: "film",
      fps: 20,
      totalFrames: 80,
      entries: [
        { entry: 0, shot: "spread-shot", start: 0, played: 4, offset: 0 },
      ],
      shots: new Map([
        ["spread-shot", { contract: contract(), compiled: compiled() }],
      ]),
    };
    return {
      version: 1,
      inputFingerprint: digest,
      fps: film.fps,
      totalFrames: film.totalFrames,
      sampleRate: 48_000,
      channels: 2,
      ...AutoMovieEngineSound.lowerFilmSoundEvents(film),
      cues: [],
      dialogue: [],
    };
  }

  /**
   * Read the required planned event by its authored id; a missing event fails the
   * owning assertions.
   */
  function eventOf(
    plan: IAutoMovieProductionSoundPlan,
    id: string,
  ): IAutoMovieProductionSoundEvent {
    return plan.events.find(
      (event: IAutoMovieProductionSoundEvent): boolean => event.event === id,
    )!;
  }

  /**
   * The mean squared distance from the centre of a box to a point drawn uniformly
   * inside it, over its half-extents: one third of its squared half-diagonal.
   */
  function boxVariance(half: { x: number; y: number; z: number }): number {
    return (half.x * half.x + half.y * half.y + half.z * half.z) / 3;
  }

  /** Squared distance between two points. */
  function squaredDistance(
    left: { x: number; y: number; z: number },
    right: { x: number; y: number; z: number },
  ): number {
    return (
      (left.x - right.x) ** 2 + (left.y - right.y) ** 2 + (left.z - right.z) ** 2
    );
  }

  /**
   * The adopted extended-source approximation combines uniform-box variance with
   * displacement between subject centres.
   *
   * The independently written formula `variance = sum_i n_i (variance_i + |c_i -
   * c|^2) / sum_i n_i` includes both authored box variance and centre
   * displacement. Omitting the displacement gives a different answer for the
   * displaced lone emitter. The box approximation is the supported planner model,
   * not the actual discrete crowd variance or an empirical acoustic measurement.
   *
   * The spacing-only cue reduces the compiled bounds at the later event while
   * preserving the count and anchor. This pair detects a planner that keeps the
   * designed spread after the cue.
   *
   * Scenarios:
   *
   * 1. A lone mass is heard at the RMS radius of the box its compiled bounds
   *    describe: one rank of five at four-metre intervals reaches 8 m, so the
   *    spread is `8 / sqrt(3)`.
   * 2. That mass closing its own intervals to half is heard at half the spread, at
   *    the same count and from the same place, so what the cue changed is the
   *    size and nothing else. Reading the designed bounds instead would report
   *    the same number twice.
   * 3. A lone source beside that mass is one combined source whose spread is the
   *    parallel-axis sum, which is strictly larger than either the mass's own
   *    spread or the count-weighted mean of the two variances. That second
   *    comparison is the cross term: without it the answer would be 4.216 m
   *    rather than 9.888 m.
   * 4. The master stage owns the headroom a crowd's own level does not: a mass of
   *    four hundred at z = -2 mixes past full scale, which the mix's analysis
   *    counts as clipped samples, and its master holds the true peak at or under
   *    the limiter ceiling with nothing clipped, while the same plan without it
   *    mixes below full scale.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios separate spacing-only bounds changes, displaced emitter variance and the measurable clipping and master-limiter outcomes.
   * @evidence contracts/development/testing.md#behavioral-verification The test plans the same formation before and after its spacing cue and observes spread and center. It adds a displaced source, then renders near and ordinary cases and checks unlimited and mastered levels.
   * @evidence contracts/development/testing.md#independent-expectations A five-member rank at four-metre spacing has half-width 8 m. A uniform interval gives RMS spread 8/sqrt(3), with half the spread when spacing halves. The independent count-weighted variance adds squared distances from each source center, so an implementation that only averages source variances cannot pass.
   */
  test("the adopted extended-source approximation combines uniform-box variance with displacement between subject centres", (): void => {
    const plan: IAutoMovieProductionSoundPlan = lowered();
    const rest: IAutoMovieProductionSoundEvent = eventOf(plan, "rest");
    const closed: IAutoMovieProductionSoundEvent = eventOf(plan, "closed");
    const mixed: IAutoMovieProductionSoundEvent = eventOf(plan, "mixed");

    // 1. the designed box.
    const restVariance: number = boxVariance({ x: CROWD_REACH, y: 0, z: 0 });
    assert.ok(rest.memberCount === CROWD_COUNT &&
        nclose(rest.spreadRadiusMeters, Math.sqrt(restVariance), 1e-9) &&
        nclose(rest.emitter.x, 0, 1e-9) &&
        nclose(rest.emitter.z, FAR_Z, 1e-9), "a mass is heard at the RMS radius of the box its bounds describe");

    // 2. the cue closes it, and only its size moves.
    const closedVariance: number = boxVariance({
      x: CROWD_REACH * CLOSED,
      y: 0,
      z: 0,
    });
    assert.ok(closed.memberCount === CROWD_COUNT &&
        nclose(closed.emitter.x, rest.emitter.x, 1e-9) &&
        nclose(closed.emitter.z, rest.emitter.z, 1e-9) &&
        nclose(closed.spreadRadiusMeters, Math.sqrt(closedVariance), 1e-9) &&
        nclose(
          closed.spreadRadiusMeters,
          rest.spreadRadiusMeters * CLOSED,
          1e-9,
        ) &&
        closed.attenuation > rest.attenuation, "a cue that closes a mass's intervals is heard as the smaller mass it makes");

    // 3. the parallel-axis sum, computed from the fixture's own geometry.
    const combinedCount: number = CROWD_COUNT + 1;
    const lone: { x: number; y: number; z: number } = {
      x: LONE_X,
      y: 0,
      z: FAR_Z,
    };
    const crowdCentre: { x: number; y: number; z: number } = {
      x: 0,
      y: 0,
      z: FAR_Z,
    };
    const combinedCentre: { x: number; y: number; z: number } = {
      x: (lone.x + CROWD_COUNT * crowdCentre.x) / combinedCount,
      y: (lone.y + CROWD_COUNT * crowdCentre.y) / combinedCount,
      z: (lone.z + CROWD_COUNT * crowdCentre.z) / combinedCount,
    };
    const combinedVariance: number =
      (1 * (0 + squaredDistance(lone, combinedCentre)) +
        CROWD_COUNT *
          (restVariance + squaredDistance(crowdCentre, combinedCentre))) /
      combinedCount;
    /** The same sum with the displacement dropped: what an average would say. */
    const withoutTheCrossTerm: number =
      (1 * 0 + CROWD_COUNT * restVariance) / combinedCount;
    assert.ok(mixed.memberCount === combinedCount &&
        nclose(mixed.emitter.x, combinedCentre.x, 1e-9) &&
        nclose(mixed.emitter.z, combinedCentre.z, 1e-9) &&
        nclose(mixed.spreadRadiusMeters, Math.sqrt(combinedVariance), 1e-9) &&
        // These comparisons distinguish the omitted displacement cross term.
        mixed.spreadRadiusMeters > rest.spreadRadiusMeters &&
        mixed.spreadRadiusMeters > Math.sqrt(withoutTheCrossTerm) + 1 &&
        nclose(Math.sqrt(withoutTheCrossTerm), 4.216, 1e-3), "several subjects combine by the parallel-axis identity, cross term included");

    // 4. the master stage owns the headroom, and the mix keeps the mass's level.
    const loud: IAutoMovieRenderedProductionSound =
      requireProductionSoundMix({
        plan,
      });
    const quiet: IAutoMovieRenderedProductionSound =
      requireProductionSoundMix({
        plan: {
          ...plan,
          events: plan.events.filter(
            (event: IAutoMovieProductionSoundEvent): boolean =>
              event.event !== "near",
          ),
        },
      });
    const mastered: IAutoMovieRenderedProductionSound =
      AutoMovieEngineSound.masterProductionSound({
        plan,
        rendered: loud,
      });
    assert.ok(eventOf(plan, "near").memberCount === NEAR_COUNT &&
        // The independently stated impulse law puts the near event over full scale.
        (0.5 *
          eventOf(plan, "near").attenuation *
          eventOf(plan, "near").densityGain) /
          Math.SQRT2 >
          1 &&
        loud.analysis.samplePeak > 1 &&
        loud.analysis.clippingSamples > 0 &&
        mastered.analysis.clippingSamples === 0 &&
        mastered.analysis.truePeakDbtp !== null &&
        mastered.analysis.truePeakDbtp <= mastered.loudness.ceilingDbtp &&
        quiet.analysis.samplePeak > 0 &&
        quiet.analysis.samplePeak < 1 &&
        quiet.analysis.clippingSamples === 0, "a mass loud enough to leave no headroom clips the mix and is limited by the master");

    assert.ok(nclose(
        eventOf(plan, "near").spreadRadiusMeters,
        Math.sqrt(boxVariance({ x: NEAR_REACH, y: 0, z: 0 })),
        1e-9,
      ), "the near mass is measured as the tight box it is");
  });
});

describe("AutoMovieEngineSound contact footsteps", (): void => {
  /** The walker's footfall of one foot at a shot second. */
  function footfall(
    foot: AutoMovieHumanoidBone,
    time: number,
    point: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
  ): IAutoMovieFootfall {
    return {
      id: `footfall:walker:${foot}:${time}`,
      node: "walker",
      foot,
      time,
      point,
      velocity,
    };
  }

  function sample(
    left: IAutoMovieVector3,
    right: IAutoMovieVector3,
  ): IAutoMovieResolvedBones {
    const bones: IAutoMovieResolvedBone[] = [];
    bones[AutoMovieEngineBoneIndex.leftFoot] = bone("leftFoot", left);
    bones[AutoMovieEngineBoneIndex.rightFoot] = bone("rightFoot", right);
    return bones;
  }

  function bone(
    name: AutoMovieHumanoidBone,
    worldPosition: IAutoMovieVector3,
  ): IAutoMovieResolvedBone {
    return {
      bone: name,
      localRotation: { x: 0, y: 0, z: 0, w: 1 },
      worldPosition,
      worldRotation: { x: 0, y: 0, z: 0, w: 1 },
    };
  }

  /** A level square floor patch spanning `[from, to]` on X and Z −5 to −1. */
  function patch(
    id: string,
    from: number,
    to: number,
    acoustic: AutoMovieAcousticMaterial,
  ): IAutoMovieSurface {
    return {
      id,
      kind: "floor",
      polygon: [
        { x: from, y: 0, z: -5 },
        { x: to, y: 0, z: -5 },
        { x: to, y: 0, z: -1 },
        { x: from, y: 0, z: -1 },
      ],
      anchor: { x: 0, y: 0, z: 0 },
      acoustic,
    };
  }

  function walker(footwear: AutoMovieAcousticMaterial): IAutoMovieModel {
    return {
      id: "walker-model",
      name: null,
      origin: "generated",
      parts: [],
      skeleton: null,
      body: null,
      materials: [],
      asset: null,
      footwear,
    };
  }

  /** The footstep strikes `surface` of `material` at `speed` m/s, both 0.3 m. */
  function strikes(
    event: IAutoMovieProductionSoundEvent,
    surface: string,
    material: AutoMovieAcousticMaterial,
    speed: number,
  ): boolean {
    const contact: IAutoMovieProductionSoundEvent.IContact = event.contact!;
    return (
      contact.participants.length === 2 &&
      contact.participants[1]!.subject === surface &&
      contact.participants[1]!.material === material &&
      contact.participants.every(
        (
          participant: IAutoMovieProductionSoundEvent.IContactParticipant,
        ): boolean => participant.sizeMeters === 0.3,
      ) &&
      nclose(contact.impactSpeed, speed, 1e-12)
    );
  }

  /**
   * A footstep is a contact between the foot and the surface under it, as fast as
   * the stance planting saw the foot land.
   *
   * Scenarios:
   *
   * 1. A foot descending from swing into stance records its touchdown velocity as
   *    the displacement into the run's first sample over that step; a foot
   *    planted from the first sample records none.
   * 2. A walker in wooden heels steps on a stone patch and then on a wood patch:
   *    each planned footstep pairs the heel's `wood` with that surface's class,
   *    at the touchdown speed.
   * 3. A footfall off every patch meets the undeclared `soft` ground.
   */
  test("A footstep is a contact between the foot and the surface under it, as fast as the stance planting saw the foot land", (): void => {
    const planted: IAutoMoviePinStanceTargets.IResult =
      AutoMovieEngineMotionPlanting.preparePinStanceTargets({
        legs: [
          { foot: "leftFoot", upper: "leftUpperLeg", lower: "leftLowerLeg" },
          { foot: "rightFoot", upper: "rightUpperLeg", lower: "rightLowerLeg" },
        ],
        times: [0, 0.1, 0.2, 0.3],
        groundAt: (): number => 0,
        tolerance: 0.02,
      })([
        sample({ x: 0, y: 0.3, z: 0 }, { x: 0.3, y: 0, z: 0 }),
        sample({ x: 0.1, y: 0.1, z: 0 }, { x: 0.3, y: 0, z: 0 }),
        sample({ x: 0.2, y: 0, z: 0 }, { x: 0.3, y: 0, z: 0 }),
        sample({ x: 0.2, y: 0, z: 0 }, { x: 0.3, y: 0, z: 0 }),
      ]);
    const [left, right]: IAutoMovieFootPlant[] = planted.plants;
    assert.ok(left?.foot === "leftFoot" &&
        left.start === 0.2 &&
        left.end === 0.3 &&
        left.touchdown !== undefined &&
        vclose(left.touchdown, { x: 1, y: -1, z: 0 }, 1e-9) &&
        right?.foot === "rightFoot" &&
        right.start === 0 &&
        right.touchdown === undefined, "the run entered from swing records the step into it");

    // The performed shot's footfalls: a right touchdown on the stone patch at
    // 0.5 m/s, a left one on the wood patch at 1 m/s and a right one off every
    // patch at 2 m/s.
    const footfalls: IAutoMovieFootfall[] = [
      footfall(
        "rightFoot",
        0.3,
        { x: -1, y: 0, z: -3 },
        { x: 0, y: -0.3, z: 0.4 },
      ),
      footfall("leftFoot", 0.6, { x: 1, y: 0, z: -3 }, { x: 0, y: -0.8, z: 0.6 }),
      footfall("rightFoot", 0.95, { x: 5, y: 0, z: -3 }, { x: 0, y: -2, z: 0 }),
    ];

    const base: IAutoMovieCompiledShotSource = productionSoundCompiled();
    const compiled: IAutoMovieCompiledShotSource = {
      ...base,
      eventSamples: [],
      scene: {
        ...base.scene,
        nodes: [
          {
            id: "walker",
            model: "walker-model",
            transform: {
              translation: { x: 0, y: 0, z: -3 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            motion: null,
            pose: null,
          },
        ],
        space: {
          id: "yard",
          surfaces: [
            patch("paving", -2, 0, "stone"),
            patch("deck", 0, 2, "wood"),
          ],
          walkable: ["paving", "deck"],
        },
      },
      models: [walker("wood")],
      shot: { ...base.shot, footfalls },
    };
    const lowered: IAutoMovieMixFilmSound.IEvents =
      AutoMovieEngineSound.lowerFilmSoundEvents({
        film: "film",
        fps: 20,
        totalFrames: 60,
        entries: [
          { entry: 0, shot: "sound-shot", start: 0, played: 2, offset: 0 },
        ],
        shots: new Map([
          [
            "sound-shot",
            { contract: shotContractFixture("sound-shot"), compiled },
          ],
        ]),
      });
    const steps: IAutoMovieProductionSoundEvent[] = footfalls.map(
      (footfall: IAutoMovieFootfall): IAutoMovieProductionSoundEvent =>
        lowered.events.find(
          (event: IAutoMovieProductionSoundEvent): boolean =>
            event.event === footfall.id,
        )!,
    );
    assert.ok(steps.every(
        (step: IAutoMovieProductionSoundEvent): boolean =>
          step.kind === "contact" &&
          step.contact!.participants[0]!.subject === "walker" &&
          step.contact!.participants[0]!.material === "wood",
      ) &&
        strikes(steps[0]!, "paving", "stone", 0.5) &&
        strikes(steps[1]!, "deck", "wood", 1), "wooden heels on stone, then on wood, at the touchdown speeds");
    assert.ok(strikes(steps[2]!, "ground", "soft", 2), "a foot off every patch meets the soft ground");
  });
});
