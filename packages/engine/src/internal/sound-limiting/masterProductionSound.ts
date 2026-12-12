import type {
  IAutoMovieMasterProductionSound,
  IAutoMovieProductionSoundAnalysis,
  IAutoMovieRenderedProductionSound,
} from "@automovie/interface";

import { measureIntegratedLoudness } from "../loudness-metering/measureIntegratedLoudness";
import { peakDecibels } from "../loudness-metering/peakDecibels";
import { prepareSoundSampleClock } from "../sound-rendering/prepareSoundSampleClock";
import { TRUE_PEAK_LIMITER } from "./TRUE_PEAK_LIMITER";
import { analyzeProductionSound } from "./analyzeProductionSound";
import { completeTruePeakMeasurement } from "./completeTruePeakMeasurement";
import { limitTruePeak } from "./limitTruePeak";

export function masterProductionSound(
  props: IAutoMovieMasterProductionSound.IProps,
): IAutoMovieRenderedProductionSound {
  const { loudness }: IAutoMovieRenderedProductionSound = props.rendered;
  const mix: Float32Array = props.rendered.pcm;
  const mixLufs: number | null = measureIntegratedLoudness(mix);
  const pcm: Float32Array = mix.slice();
  let gainDb: number = 0;
  let limiterGainDb: number = 0;
  let measured: Parameters<typeof analyzeProductionSound>[3];
  if (mixLufs !== null) {
    gainDb = loudness.intent.integratedLufs - mixLufs;
    for (let attempt: number = 0; attempt < 5; ++attempt) {
      const gain: number = 10 ** (gainDb / 20);
      for (let index: number = 0; index < mix.length; ++index)
        pcm[index] = Math.fround(mix[index]! * gain);
      const limited: ReturnType<typeof limitTruePeak> = limitTruePeak({
        pcm,
        sampleRate: 48_000,
        ceilingDbtp: loudness.ceilingDbtp,
        lookAheadSeconds: TRUE_PEAK_LIMITER.lookAheadSeconds,
        releaseSeconds: TRUE_PEAK_LIMITER.releaseSeconds,
      });
      limiterGainDb = limited.gainDb;
      const integratedLufs: number | null = measureIntegratedLoudness(pcm);
      const miss: number =
        loudness.intent.integratedLufs - (integratedLufs ?? -Infinity);
      if (Math.abs(miss) <= 0.01 || attempt === 4) {
        measured = {
          integratedLufs,
          truePeakDbtp: peakDecibels(
            completeTruePeakMeasurement(pcm, limited.peak),
          ),
        };
        break;
      }
      gainDb += miss;
    }
  }

  const analysis: IAutoMovieProductionSoundAnalysis = analyzeProductionSound(
    props.plan,
    pcm,
    prepareSoundSampleClock(props.plan),
    measured,
  );
  if (
    mixLufs !== null &&
    (analysis.integratedLoudness === null ||
      Math.abs(analysis.integratedLoudness - loudness.intent.integratedLufs) >
        loudness.intent.toleranceLu)
  )
    throw new Error(
      `Production sound master measures ${analysis.integratedLoudness?.toFixed(2) ?? "below the absolute gate"} LUFS after a ${gainDb.toFixed(2)} dB gain and true-peak limiting to ${loudness.ceilingDbtp} dBTP, missing the ${loudness.intent.integratedLufs} LUFS target by more than ${loudness.intent.toleranceLu} LU.`,
    );
  return {
    pcm,
    analysis,
    loudness: { ...loudness, master: { mixLufs, gainDb, limiterGainDb } },
  };
}
