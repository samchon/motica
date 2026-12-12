import type { IAutoMovieRandom } from "@automovie/interface";

/** Bind the indexed quiet-motion frequencies and their phases. */
export function prepareMotionNoiseSpectrum(
  random: IAutoMovieRandom,
  maxFrequency: number,
  terms: number,
): (time: number, scale: number) => number {
  if (maxFrequency <= 0 || terms <= 0)
    throw new Error("Smooth noise needs a positive frequency and term count");
  const rates: number[] = [];
  const phases: number[] = [];
  for (let k: number = 0; k < terms; ++k) {
    const frequency: number = maxFrequency * (0.3 + 0.7 * random.float(2 * k));
    rates.push(2 * Math.PI * frequency);
    phases.push(2 * Math.PI * random.float(2 * k + 1));
  }
  return (time: number, scale: number): number => {
    let sum: number = 0;
    for (let k = 0; k < terms; ++k)
      sum += Math.sin(rates[k]! * time * scale + phases[k]!);
    return sum;
  };
}
