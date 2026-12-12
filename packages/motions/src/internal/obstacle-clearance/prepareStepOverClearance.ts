import { AutoMovieEngineMotionSampling } from "@automovie/engine";

import { WALK_FOOT_STANCE_RISE } from "../walk-foot-contacts/WALK_FOOT_STANCE_RISE";
import { STEP_OVER_CLEARANCE_MAXIMUM_BIN_REFINEMENTS as MAXIMUM_BIN_REFINEMENTS } from "./STEP_OVER_CLEARANCE_MAXIMUM_BIN_REFINEMENTS";

/**
 * Prepare a continuous height allowance for an articulated sole.
 *
 * The bin endpoints both carry the greatest constraint measured in that bin.
 * Interpolate between them with the same minimum-jerk law as the crossing, so
 * changing the constraining socket at a kerb face cannot step the ankle up.
 * The contact fade vanishes with zero rate and acceleration at each footfall.
 * Between its samples the caller still checks the displayed sole.
 */
export function prepareStepOverClearance(
  { start, end }: { start: number; end: number },
  needed: (t: number) => number,
): {
  times: readonly number[];
  at(t: number): number;
  revision(t: number): number;
  include(t: number, lift: number): boolean;
} {
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const duration: number = end - start;
  const count: number = Math.max(
    4,
    Math.ceil(duration / (WALK_FOOT_STANCE_RISE / 4)),
  );
  const width: number = duration / count;
  const fade: number = Math.min(2 * width, duration / 4);
  const peaks: number[] = [];
  const additions: number[] = Array.from({ length: count }, () => 0);
  const revisions: number[] = Array.from({ length: count }, () => 0);
  let previous: number = 0;
  for (let i: number = 0; i < count; ++i) {
    let peak: number = previous;
    for (const part of [0.25, 0.5, 0.75, 1]) {
      const local: number = (i + part) * width;
      const placed: number = start + local;
      const lift: number = placed < end ? needed(placed) : 0;
      // The caller measures an admissible local height with part of the film
      // allowance already reserved. Keep that height through the contact fade.
      previous = lift > 0 ? lift / envelope(local) : 0;
      peak = Math.max(peak, previous);
    }
    peaks.push(peak);
  }
  const times: readonly number[] = Array.from(
    { length: count + 1 },
    (_, i): number => (i === count ? end : start + i * width),
  );
  return { times, at, revision, include };

  function at(t: number): number {
    const local: number = t - start;
    if (local <= 0 || local >= duration) return 0;
    const i: number = bin(local);
    const a: number = Math.max(peaks[i - 1] ?? 0, peaks[i]!);
    const b: number = Math.max(peaks[i]!, peaks[i + 1] ?? 0);
    const u: number = share((local - i * width) / width);
    return envelope(local) * (a + (b - a) * u);
  }

  function revision(t: number): number {
    const local: number = t - start;
    return local <= 0 || local >= duration ? 0 : revisions[bin(local)]!;
  }

  // Include additional clearance raised by a fitter probe. Both endpoint
  // heights inherit the constraint, so it raises the span without kinking it.
  function include(t: number, lift: number): boolean {
    const local: number = t - start;
    if (local <= 0 || local >= duration) return false;
    const i: number = bin(local);
    const demand: number = lift / envelope(local);
    if (demand <= peaks[i]! || additions[i]! >= MAXIMUM_BIN_REFINEMENTS)
      return false;
    // A bin's peak changes only its two endpoint maxima. The preceding and
    // following bins share one endpoint each, so every other pose remains
    // valid at exactly the same height.
    const left: boolean = demand > (peaks[i - 1] ?? 0);
    const right: boolean = demand > (peaks[i + 1] ?? 0);
    if (left && i > 0) ++revisions[i - 1]!;
    if (right && i + 1 < count) ++revisions[i + 1]!;
    if (left || right) ++revisions[i]!;
    ++additions[i]!;
    peaks[i] = demand;
    return true;
  }

  function bin(local: number): number {
    return Math.min(count - 1, Math.floor(local / width));
  }

  function envelope(local: number): number {
    return share(Math.min(1, local / fade, (duration - local) / fade));
  }
}
