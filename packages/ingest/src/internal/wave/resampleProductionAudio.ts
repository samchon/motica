import { AutoMovieEngineMath } from "@automovie/engine";

/**
 * Resamples mono audio by band-limited interpolation.
 *
 * Supply positive safe-integer rates in Hz. The rounded output length can be
 * zero. Samples outside the source are zero. Uses Smith and Gossett, ICASSP
 * 1984, "A flexible sampling-rate conversion method", in its rational
 * polyphase form (Crochiere and Rabiner, Multirate Digital Signal Processing,
 * 1983, §3.3; SciPy `resample_poly`): with `to / from` reduced to `L / M`,
 * output `i` sits at input `⌊iM / L⌋` plus the fraction `(iM mod L) / L`, so
 * outputs with one remainder share one row of weights. Prepare each row on
 * its first use and bound it to offsets that can read the source at one of
 * that phase's occurrences.
 */
export function resampleProductionAudio(
  source: Float32Array,
  from: number,
  to: number,
): Float32Array {
  const sourceLength: number = source.length;
  const length: number = Math.round((sourceLength * to) / from);
  const output: Float32Array = new Float32Array(length);

  // The kernel's argument is in units of the low-pass's zero-crossing spacing.
  // Downsampling stretches that spacing over more input samples and scales the
  // kernel down by the same factor, so its DC gain stays one at either rate.
  const scale: number = Math.min(1, to / from) * ROLLOFF;
  const reach: number = Math.ceil(ZERO_CROSSINGS / scale);
  const divisor: number = greatestCommonDivisor(from, to);
  const phases: number = to / divisor;
  const advance: number = from / divisor;

  // Step the position by whole and remainder parts, so every value stays an
  // integer below `2^53` however long the source or large the rates.
  const stride: number = Math.floor(advance / phases);
  const carry: number = advance % phases;
  // After `phases` outputs, the same remainder recurs `advance` samples later.
  // Only that next occurrence needs the row kept alive.
  const rows: (IResamplePhase | undefined)[] | null =
    phases < length ? new Array<IResamplePhase | undefined>(phases) : null;
  let centre: number = 0;
  let remainder: number = 0;
  for (let index: number = 0; index < length; ++index) {
    let phase: IResamplePhase | undefined = rows?.[remainder];
    const reuses: boolean = index + phases < length;
    if (phase === undefined) {
      // Every later use of this phase shifts its input centre by `advance`.
      // The first centre sets the rightmost eligible tap and the last centre
      // sets the leftmost. Clip both to the interpolation kernel's support.
      const lastCentre: number = reuses
        ? centre + Math.floor((length - 1 - index) / phases) * advance
        : centre;
      phase = preparePhase(
        remainder / phases,
        Math.max(-reach, -lastCentre),
        Math.min(reach, sourceLength - 1 - centre),
        scale,
      );
      if (reuses) rows![remainder] = phase;
    } else if (!reuses) rows![remainder] = undefined;
    const weights: number[] = phase.weights;
    const first: number = centre + phase.first;
    const end: number = Math.min(sourceLength, first + weights.length);
    let sum: number = 0;
    for (let input: number = Math.max(0, first); input < end; ++input)
      sum += source[input]! * weights[input - first]!;
    output[index] = sum * scale;

    centre += stride;
    if (remainder >= phases - carry) {
      remainder -= phases - carry;
      ++centre;
    } else remainder += carry;
  }
  return output;
}

/** Contiguous taps inside the filter support, in input sample order. */
interface IResamplePhase {
  first: number;
  weights: number[];
}

/** Euclid's algorithm on two positive safe integers. */
function greatestCommonDivisor(left: number, right: number): number {
  while (right !== 0) {
    const rest: number = left % right;
    left = right;
    right = rest;
  }
  return left;
}

/** Sample the same kernel at one exact fractional input position. */
function preparePhase(
  phase: number,
  minimum: number,
  maximum: number,
  scale: number,
): IResamplePhase {
  const weights: number[] = [];
  let first: number = minimum;
  for (let offset: number = minimum; offset <= maximum; ++offset) {
    const distance: number = Math.abs(phase - offset) * scale;
    if (distance >= ZERO_CROSSINGS) continue;
    if (weights.length === 0) first = offset;
    weights.push(kernelWeight(distance));
  }
  return { first, weights };
}

/** Linearly interpolate the fixed sinc table inside its support. */
function kernelWeight(distance: number): number {
  const at: number = distance * TABLE_DENSITY;
  const entry: number = Math.floor(at);
  return KERNEL[entry]! + (at - entry) * (KERNEL[entry + 1]! - KERNEL[entry]!);
}

/**
 * Zero crossings of the sinc on each side of the centre. With `ROLLOFF` and the
 * Kaiser window below, the filter spans `2 × 32 / 0.9 ≈ 71` input samples when
 * upsampling, which gives a transition band of about 0.44 rad per input sample
 * by Kaiser's design formula `Δω = (A − 8) / (2.285 M)` (Oppenheim and Schafer,
 * Discrete-Time Signal Processing, 3rd ed., §7.6): 1.7 kHz at a 24 kHz source.
 */
const ZERO_CROSSINGS: number = 32;

/**
 * Cutoff as a fraction of the lower Nyquist frequency. At 0.9 the transition
 * band of a 24 kHz source runs from about 9.95 to 11.65 kHz, so speech up to 10
 * kHz passes and the first image of any passband tone lies in the stopband.
 */
const ROLLOFF: number = 0.9;

/**
 * Kaiser window stopband attenuation in dB, the design target `A`.
 */
const STOPBAND_DB: number = 80;

/**
 * Kernel table entries per zero crossing; Smith and Gossett interpolate
 * linearly between them.
 */
const TABLE_DENSITY: number = 512;

/**
 * The windowed sinc `sinc(u) × I0(β √(1 − (u/Z)²)) / I0(β)` at `u = i /
 * TABLE_DENSITY`, for `u` from 0 to `ZERO_CROSSINGS`, followed by one zero so
 * the last interpolation step ends at the window's edge. `β = 0.1102 (A − 8.7)`
 * is Kaiser's shape for an attenuation `A` above 50 dB (Oppenheim and Schafer,
 * §7.6.1).
 */
const KERNEL: Float64Array = ((): Float64Array => {
  const beta: number = 0.1102 * (STOPBAND_DB - 8.7);
  const entries: number = ZERO_CROSSINGS * TABLE_DENSITY;
  const table: Float64Array = new Float64Array(entries + 2);
  const norm: number = AutoMovieEngineMath.kaiserBesselI0(beta);
  for (let index: number = 0; index <= entries; ++index) {
    const u: number = index / TABLE_DENSITY;
    const sinc: number = u === 0 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
    const ratio: number = u / ZERO_CROSSINGS;
    table[index] =
      (sinc *
        AutoMovieEngineMath.kaiserBesselI0(
          beta * Math.sqrt(Math.max(0, 1 - ratio * ratio)),
        )) /
      norm;
  }
  return table;
})();
