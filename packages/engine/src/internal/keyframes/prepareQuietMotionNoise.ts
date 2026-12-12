import type { IAutoMovieRandom } from "@automovie/interface";

import { prepareMotionNoiseSpectrum } from "./prepareMotionNoiseSpectrum";

/** Bind the quiet stand spectrum to an open, absolute clock. */
export function prepareQuietMotionNoise(
  random: IAutoMovieRandom,
  maxFrequency: number,
  terms: number,
): (time: number) => number {
  const spectrum: ReturnType<typeof prepareMotionNoiseSpectrum> =
    prepareMotionNoiseSpectrum(random, maxFrequency, terms);
  const normalizer: number = Math.sqrt(terms);
  return (time: number): number => spectrum(time, 1) / normalizer;
}
