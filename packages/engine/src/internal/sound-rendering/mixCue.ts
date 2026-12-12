import {
  IAutoMovieProductionSoundCue,
  IAutoMovieProductionSoundPlan,
  type IAutoMovieRandom,
} from "@automovie/interface";

import type { IRenderProductionSoundCueSampleRanges } from "./IRenderProductionSoundCueSampleRanges";
import { accumulateMixSample } from "./accumulateMixSample";
import { noiseStream } from "./noiseStream";
import type { ISoundSampleClock } from "./prepareSoundSampleClock";
import { seededNoise } from "./seededNoise";

/**
 * Mix one cue into the stereo master.
 *
 * The cue plays its source trim read at unit sample rate under the authored
 * fades, or the bus stand-in when the asset is absent. No rate reconciliation
 * extends the trim.
 *
 * @param pcm The interleaved stereo mix.
 * @param sampleRate The plan's sample rate.
 * @param cue The cue to mix.
 * @param range The cue's presentation span and source trim in samples.
 * @param source The adopted mono asset, or undefined to play the stand-in.
 * @param scoreEnvelope Per-sample gain on the presentation clock, or undefined
 *   for unity.
 * @param sampleAtFrame The prepared conversion to the presentation clock.
 */
export function mixCue(
  pcm: Float32Array<ArrayBufferLike>,
  sampleRate: IAutoMovieProductionSoundPlan["sampleRate"],
  cue: IAutoMovieProductionSoundCue,
  range: IRenderProductionSoundCueSampleRanges,
  source: Float32Array<ArrayBufferLike> | undefined,
  scoreEnvelope: Float32Array | undefined,
  sampleAtFrame: ISoundSampleClock["at"],
): void {
  if (cue.gain === 0) return;
  const start: number = range.presentation.start;
  const length: number = range.presentation.end - start;
  const fadeIn: number = sampleAtFrame(cue.fadeInFrames);
  const fadeOut: number = sampleAtFrame(cue.fadeOutFrames);
  // Everything constant across the cue, read once. A film-length cue runs this
  // loop tens of millions of times, so a value derived inside it is derived per
  // sample: at half an hour that is the difference between a mix that costs its
  // buffer and one that costs several.
  const played: Float32Array | undefined = source;
  const stream: IAutoMovieRandom = noiseStream(cue.seed);
  for (let index: number = 0; index < length; ++index) {
    const fade: number =
      Math.min(1, fadeIn === 0 ? 1 : index / fadeIn) *
      Math.min(1, fadeOut === 0 ? 1 : (length - index) / fadeOut);
    // The trim is read at unit rate from its own start tick. Its source and
    // presentation intervals carry the same frame count through the same
    // nearest-tick rule, so they agree to within one sample of grid phase; the
    // last presentation sample reads the asset only while the trim and the
    // generation both still reach it, and is silent otherwise. A stretch that
    // reconciled the two by resampling would be a rate change the author never
    // asked for, and a read past the trim would leave the declared source.
    const at: number = range.source.start + index;
    let signal: number;
    if (played !== undefined) {
      signal = at < range.source.end && at < played.length ? played[at]! : 0;
    } else {
      // Derived only where it is used: a cue playing its asset never needs the
      // stand-in, and a film-length cue that computed one anyway would pay for
      // a sound nobody hears.
      const t: number = at / sampleRate;
      signal =
        cue.bus === "music"
          ? Math.sin(2 * Math.PI * 110 * t) * 0.18 +
            Math.sin(2 * Math.PI * 165 * t) * 0.12 +
            Math.sin(2 * Math.PI * 220 * t) * 0.08
          : cue.bus === "ambience"
            ? seededNoise(stream, at) * 0.09 +
              Math.sin(2 * Math.PI * 48 * t) * 0.04
            : cue.bus === "effects"
              ? seededNoise(stream, at) * 0.16
              : Math.sin(2 * Math.PI * 175 * t) * 0.08;
    }
    const scoreGain: number = scoreEnvelope?.[start + index] ?? 1;
    const value: number = signal * cue.gain * fade * scoreGain;
    accumulateMixSample(pcm, (start + index) * 2, value);
    accumulateMixSample(pcm, (start + index) * 2 + 1, value);
  }
}
