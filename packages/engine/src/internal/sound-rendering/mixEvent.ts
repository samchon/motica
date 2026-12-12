import {
  IAutoMovieProductionSoundEvent,
  IAutoMovieProductionSoundPlan,
  type IAutoMovieRandom,
} from "@automovie/interface";

import type { IProductionContactVoice } from "../contact-foley/IProductionContactVoice";
import { productionContactVoice } from "../contact-foley/productionContactVoice";
import { sampleProductionContactTone } from "../contact-foley/sampleProductionContactTone";
import { soundEventTone } from "../contact-foley/soundEventTone";
import type { IMixEventPropagation } from "./IMixEventPropagation";
import { accumulateMixSample } from "./accumulateMixSample";
import { noiseStream } from "./noiseStream";
import type { ISoundSampleClock } from "./prepareSoundSampleClock";
import { seededNoise } from "./seededNoise";

/**
 * Mix the event's procedural voice from emission or declared arrival.
 *
 * A segment-trimmed event is skipped. Per-event pan, filter and density gains
 * feed the same Float32 accumulation order. A contact plays its modal voice
 * (`productionContactVoice`) from its planned quantities: the modes carry their
 * own decay, the voice lasts until it has fallen by 60 dB, and the impact
 * speed scales the whole event, onset impulse included, since an impact's
 * radiated pressure is linear in its speed. Every other kind plays its fixed
 * tone under the shared envelope.
 *
 * @param pcm The interleaved stereo mix.
 * @param sampleRate The plan's sample rate.
 * @param event The event to mix.
 * @param sampleAtFrame The prepared conversion to the presentation clock.
 */
export function mixEvent(
  pcm: Float32Array<ArrayBufferLike>,
  sampleRate: IAutoMovieProductionSoundPlan["sampleRate"],
  event: IAutoMovieProductionSoundEvent,
  sampleAtFrame: ISoundSampleClock["at"],
): void {
  const durationSeconds: Record<
    Exclude<typeof event.kind, "contact">,
    number
  > = {
    arrival: 0.7,
    break: 0.48,
    reveal: 1.1,
    transition: 0.55,
  };
  const propagation: IMixEventPropagation | undefined = event.propagation;
  if (propagation?.boundary === "trimmed-at-segment") return;
  const start: number = sampleAtFrame(propagation?.arrivalFrame ?? event.frame);
  let voice: IProductionContactVoice | undefined;
  let seconds: number;
  if (event.kind === "contact") {
    voice = productionContactVoice(event.contact, sampleRate / 2);
    seconds = voice.seconds;
  } else seconds = durationSeconds[event.kind];
  const length: number = Math.round(seconds * sampleRate);
  const level: number = voice?.level ?? 1;
  const left: number = Math.sqrt((1 - event.pan) * 0.5);
  const right: number = Math.sqrt((1 + event.pan) * 0.5);
  const spectralGain: number = propagation?.highFrequencyGain ?? 1;
  let filtered: number = 0;
  const stream: IAutoMovieRandom = noiseStream(event.seed);
  for (
    let index: number = 0;
    index < length && start + index < pcm.length / 2;
    ++index
  ) {
    const t: number = index / sampleRate;
    const noise: number = seededNoise(stream, index);
    let base: number;
    if (voice === undefined) {
      const normalized: number = index / Math.max(1, length - 1);
      base =
        soundEventTone(event.kind, t, normalized, noise) *
        Math.exp(-5 * normalized);
    } else base = sampleProductionContactTone(voice, t, noise);
    const impulse: number = index === 0 ? 1 : 0;
    const dry: number = level * (base * 0.28 + impulse * 0.5);
    filtered += spectralGain * (dry - filtered);
    // Apply the declared equal-source density model before the master limiter,
    // preserving source-relative levels rather than clipping individual masses.
    const value: number =
      filtered *
      (propagation?.distanceGain ?? event.attenuation) *
      event.densityGain;
    accumulateMixSample(pcm, (start + index) * 2, value * left);
    accumulateMixSample(pcm, (start + index) * 2 + 1, value * right);
  }
}
