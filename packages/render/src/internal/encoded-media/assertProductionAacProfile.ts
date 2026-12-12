import type {
  IAutoMovieProductionAacDescription,
  IAutoMovieProductionAudioProbe,
} from "@automovie/interface";

import { PRODUCTION_AAC_PROFILE } from "./PRODUCTION_AAC_PROFILE";

/**
 * Refuse a probed MP4 audio track unlike the delivery encoder's AAC profile.
 *
 * The sample entry must be `mp4a` with an AudioSpecificConfig declaring AAC-LC,
 * 48,000 Hz and two channels, as {@link PRODUCTION_AAC_PROFILE} holds; the
 * sample entry's own channel count and rate and the track's media timescale
 * must agree with them; and the track must hold at least one coded sample.
 * Presentation timing is not checked here: the decoded delivery audit measures
 * what the track presents. The first difference, in that order, throws an
 * `Error` whose message starts with `unsupported-audio-profile.<field>` and
 * names the expected and observed values.
 *
 * @param actual The audio track facts a probe read from the file.
 * @throws At the first field that differs from the profile.
 */
export function assertProductionAacProfile(
  actual: IAutoMovieProductionAudioProbe,
): void {
  const entry: IAutoMovieProductionAacDescription = actual.sampleEntry;
  const comparisons: Array<[string, unknown, unknown]> = [
    ["codec", PRODUCTION_AAC_PROFILE.codec, entry.codec],
    [
      "audioObjectType",
      PRODUCTION_AAC_PROFILE.audioObjectType,
      entry.audioObjectType,
    ],
    ["sampleRate", PRODUCTION_AAC_PROFILE.sampleRate, entry.sampleRate],
    ["channelCount", PRODUCTION_AAC_PROFILE.channelCount, entry.channelCount],
    [
      "sampleEntry.channels",
      PRODUCTION_AAC_PROFILE.channelCount,
      actual.channels,
    ],
    [
      "sampleEntry.sampleRate",
      PRODUCTION_AAC_PROFILE.sampleRate,
      actual.sampleRate,
    ],
    [
      "timebase.mediaTimescale",
      PRODUCTION_AAC_PROFILE.sampleRate,
      actual.timebase.mediaTimescale,
    ],
    ["sampleCount", true, actual.sampleCount > 0],
  ];
  const mismatch: [string, unknown, unknown] | undefined = comparisons.find(
    ([, expected, observed]: [string, unknown, unknown]): boolean =>
      expected !== observed,
  );
  if (mismatch !== undefined)
    throw new Error(
      `unsupported-audio-profile.${mismatch[0]}: expected ${String(mismatch[1])}, observed ${String(mismatch[2])}.`,
    );
}
