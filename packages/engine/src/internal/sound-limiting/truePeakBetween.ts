import { TRUE_PEAK_HALF_PHASE } from "./TRUE_PEAK_HALF_PHASE";
import { TRUE_PEAK_QUARTER_PHASE } from "./TRUE_PEAK_QUARTER_PHASE";
import { TRUE_PEAK_THREE_QUARTER_PHASE } from "./TRUE_PEAK_THREE_QUARTER_PHASE";

/**
 * Find the largest absolute 4× interpolant between two neighbouring samples.
 *
 * The window is the 24 samples `x[n − 11] … x[n + 12]` of one channel: sample
 * `t`, for `t` from 0 to 23, is read `t` strides after `samples[start]`. The
 * three interpolants lie a quarter, a half and three quarters of a sample
 * after `x[n]` (ITU-R BS.1770-5 Annex 2). The caller supplies a whole window;
 * zeros stand for samples outside the signal.
 *
 * @param samples Samples holding the window.
 * @param start Index of `x[n − 11]`.
 * @param stride Distance between consecutive samples of the channel: 1 for a
 *   mono run, 2 for one channel of interleaved stereo.
 * @returns The largest absolute interpolant, a linear amplitude.
 */
export function truePeakBetween(
  samples: ArrayLike<number>,
  start: number,
  stride: number,
): number {
  // One pass over the window feeds all three phases: every sample of a film
  // runs through here, so the three accumulators share each read.
  let quarter: number = 0;
  let half: number = 0;
  let threeQuarters: number = 0;
  for (let tap: number = 0; tap < TRUE_PEAK_QUARTER_PHASE.length; ++tap) {
    const x: number = samples[start + tap * stride]!;
    quarter += x * TRUE_PEAK_QUARTER_PHASE[tap]!;
    half += x * TRUE_PEAK_HALF_PHASE[tap]!;
    threeQuarters += x * TRUE_PEAK_THREE_QUARTER_PHASE[tap]!;
  }
  return Math.max(Math.abs(quarter), Math.abs(half), Math.abs(threeQuarters));
}
