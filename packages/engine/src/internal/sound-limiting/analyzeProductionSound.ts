import type {
  IAutoMovieLoudnessMeter,
  IAutoMovieProductionSoundAnalysis,
  IAutoMovieProductionSoundEvent,
  IAutoMovieProductionSoundPlan,
} from "@automovie/interface";

import { createLoudnessMeter } from "../loudness-metering/createLoudnessMeter";
import type { ISoundSampleClock } from "../sound-rendering/prepareSoundSampleClock";

/**
 * Analyze the exact limited stereo master and measure mixed peaks near expected
 * event times.
 *
 * Loudness and true peak come from the master loop or one BS.1770-5 meter pass.
 * The sample peak, the samples outside [−1, 1] and the longest run of frames
 * under 1e−5 on both channels come from one scan of the same samples.
 */
export function analyzeProductionSound(
  plan: IAutoMovieProductionSoundPlan,
  pcm: Float32Array,
  clock: ISoundSampleClock,
  measuredMaster?: Pick<
    IAutoMovieLoudnessMeter.IMeasurement,
    "integratedLufs" | "truePeakDbtp"
  >,
): IAutoMovieProductionSoundAnalysis {
  let peak: number = 0;
  let clipping: number = 0;
  let longestSilence: number = 0;
  let silence: number = 0;
  for (let frame: number = 0; frame < pcm.length / 2; ++frame) {
    const left: number = Math.abs(pcm[frame * 2]!);
    const right: number = Math.abs(pcm[frame * 2 + 1]!);
    peak = Math.max(peak, left, right);
    clipping += (left > 1 ? 1 : 0) + (right > 1 ? 1 : 0);
    if (Math.max(left, right) < 1e-5) {
      silence += 1;
      longestSilence = Math.max(longestSilence, silence);
    } else silence = 0;
  }
  let measured: typeof measuredMaster = measuredMaster;
  if (measured === undefined) {
    const meter: IAutoMovieLoudnessMeter = createLoudnessMeter(2);
    meter.push(pcm);
    measured = meter.measure();
  }
  const sampleFrames: number = pcm.length / 2;
  const radius: number = plan.events.length === 0 ? 0 : Math.max(1, clock.at(1));
  const { numerator, denominator } = clock.frameRate;
  return {
    version: 2,
    sampleRate: 48_000,
    sampleFrames,
    runtimeSeconds: sampleFrames / plan.sampleRate,
    integratedLoudness: measured.integratedLufs,
    truePeakDbtp: measured.truePeakDbtp,
    samplePeak: peak,
    clippingSamples: clipping,
    longestSilenceSeconds: longestSilence / plan.sampleRate,
    eventAlignment: plan.events.map(
      (
        event: IAutoMovieProductionSoundEvent,
      ): {
        id: string;
        expectedSeconds: number;
        peakSeconds: number;
        errorFrames: number;
        passed: boolean;
      } => {
        const expectedFrame: number =
          event.propagation?.boundary === "trimmed-at-segment"
            ? event.frame
            : (event.propagation?.arrivalFrame ?? event.frame);
        const expected: number = clock.at(expectedFrame);
        let peakSample: number = expected;
        let peakValue: number = -1;
        for (
          let sample: number = Math.max(0, expected - radius);
          sample <= Math.min(sampleFrames - 1, expected + radius);
          ++sample
        ) {
          const value: number = Math.max(
            Math.abs(pcm[sample * 2]!),
            Math.abs(pcm[sample * 2 + 1]!),
          );
          if (value > peakValue) {
            peakValue = value;
            peakSample = sample;
          }
        }
        const errorFrames: number =
          (Math.abs(peakSample - expected) * numerator) /
          (plan.sampleRate * denominator);
        return {
          id: event.id,
          expectedSeconds: expected / plan.sampleRate,
          peakSeconds: peakSample / plan.sampleRate,
          errorFrames,
          passed: peakValue > 1e-5 && errorFrames <= 1,
        };
      },
    ),
  };
}
