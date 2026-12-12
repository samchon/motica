import type { IAutoMovieRandom } from "@automovie/interface";

import { prepareMotionNoiseSpectrum } from "./prepareMotionNoiseSpectrum";

/** Bind an indexed spectrum inside a contact-preserving motion window. */
export function prepareSeededSmoothNoise(
  random: IAutoMovieRandom,
  duration: number,
  maxFrequency: number,
  terms: number = 4,
): (ratio: number) => number {
  if (duration <= 0)
    throw new Error("Smooth noise needs a positive duration, frequency and term count");
  const spectrum: ReturnType<typeof prepareMotionNoiseSpectrum> =
    prepareMotionNoiseSpectrum(random, maxFrequency, terms);
  const normalizer = Math.sqrt(terms);
  return (ratio: number): number => {
    if (ratio <= 0 || ratio >= 1) return 0;
    const sum: number = spectrum(ratio, duration);
    const bump = 16 * ratio * ratio * (1 - ratio) * (1 - ratio);
    return (bump * bump * sum) / normalizer;
  };
}
