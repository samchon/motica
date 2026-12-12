import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { ICandidate } from "./ICandidate";
import { STEP } from "./STEP";
import { TOLERANCE } from "./TOLERANCE";
import { meets } from "./meets";
import type { prepareCandidates } from "./prepareCandidates";

/** Find the first grid hit, then close on its admitted side to a microsecond. */
export function first(
  candidates: ReturnType<typeof prepareCandidates>,
  lo: number,
  hi: number,
): IAutoMovieResult<ICandidate | undefined, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  function probe(t: number): ReturnType<typeof first> {
    const result: ReturnType<typeof candidates> = candidates(t);
    warnings.push(...(result.warnings ?? []));
    if (!result.success) return { ...result, ...(warnings.length === 0 ? {} : { warnings }) };
    let chosen: ICandidate | undefined;
    for (const hand of result.value)
      if (meets(hand.reading, t) &&
          (chosen === undefined || hand.reading.slack > chosen.reading.slack))
        chosen = hand;
    return { success: true, value: chosen };
  }
  const count: number = Math.ceil((hi - lo) / STEP);
  let lower: number = lo;
  for (let i: number = 0; i <= count; ++i) {
    const time: number = Math.min(hi, lo + i * STEP);
    const result: ReturnType<typeof probe> = probe(time);
    if (!result.success) return result;
    if (result.value === undefined) {
      lower = time;
      continue;
    }
    // AutoMovie 4ad0dd0942, bracketedBisection. Here the lower end is a
    // miss. Keep the complete admitted sample at the other end so neither
    // the winning hand nor its findings have to be measured again.
    let upper: ICandidate = result.value;
    while (upper.time - lower > TOLERANCE) {
      const middle: number = lower + (upper.time - lower) / 2;
      if (middle === lower || middle === upper.time) break;
      const sampled: ReturnType<typeof probe> = probe(middle);
      if (!sampled.success) return sampled;
      if (sampled.value === undefined) lower = middle;
      else upper = sampled.value;
    }
    return { success: true, value: upper, ...(warnings.length === 0 ? {} : { warnings }) };
  }
  return { success: true, value: undefined, ...(warnings.length === 0 ? {} : { warnings }) };
}
