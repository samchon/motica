import { AutoMovieEngineLoftPoint } from "@automovie/engine";
import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { HUMAN_APERTURE_SPAN_TURN } from "./HUMAN_APERTURE_SPAN_TURN";

/**
 * The phase of a chain's section at a station where a cost of its point is
 * least: a scan of the whole section from the guess (two chains need not
 * share a phase convention), then Newton on the cost's slope.
 */
export function humanApertureSpanNearest(
  chain: IAutoMovieLoftChain,
  s: number,
  cost: (x: readonly number[]) => number,
  guess: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  const section: ReturnType<typeof AutoMovieEngineLoftPoint.sampler> =
    AutoMovieEngineLoftPoint.sampler(chain, s);
  if (!section.success) return section;
  const at: typeof section.value = section.value;
  const warnings: IAutoMovieGeometryError[] = [...(section.warnings ?? [])];
  function sample(t: number): ReturnType<typeof at> {
    const result: ReturnType<typeof at> = at(t);
    if (result.warnings !== undefined) warnings.push(...result.warnings);
    return result;
  }
  let t: number = guess;
  const initial: ReturnType<typeof at> = sample(t);
  if (!initial.success) return { ...initial, warnings };
  let least: number = cost(initial.value);
  for (let k: number = -256; k < 256; k++) {
    if (k === 0) continue;
    const u: number = guess + (k * Math.PI) / 256;
    const candidate: ReturnType<typeof at> = sample(u);
    if (!candidate.success) return { ...candidate, warnings };
    const d: number = cost(candidate.value);
    if (d < least) {
      least = d;
      t = u;
    }
  }
  for (let k: number = 0; k < 20; k++) {
    const before: ReturnType<typeof at> = sample(t - HUMAN_APERTURE_SPAN_TURN);
    if (!before.success) return { ...before, warnings };
    if (k > 0) {
      const centre: ReturnType<typeof at> = sample(t);
      if (!centre.success) return { ...centre, warnings };
      least = cost(centre.value);
    }
    const after: ReturnType<typeof at> = sample(t + HUMAN_APERTURE_SPAN_TURN);
    if (!after.success) return { ...after, warnings };
    const g0: number = cost(before.value);
    const g1: number = least;
    const g2: number = cost(after.value);
    const slope: number = (g2 - g0) / (2 * HUMAN_APERTURE_SPAN_TURN);
    const bend: number = (g2 - 2 * g1 + g0) / (HUMAN_APERTURE_SPAN_TURN * HUMAN_APERTURE_SPAN_TURN);
    if (bend <= 0) break;
    const step: number = Math.max(-0.05, Math.min(0.05, slope / bend));
    t -= step;
    if (Math.abs(step) < 1e-10) break;
  }
  return { success: true, value: t, warnings };
}
