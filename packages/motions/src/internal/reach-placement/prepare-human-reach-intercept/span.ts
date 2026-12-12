import type { IAutoMovieErrorRange, IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { ICandidate } from "./ICandidate";
import type { prepareCandidates } from "./prepareCandidates";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { IFlight } from "./IFlight";
import { STEP } from "./STEP";
import { meets } from "./meets";

/**
 * The seconds of the flight at which some hand could meet the prop, on the
 * bracketing grid; none when no second can.
 */
export function span(
  flight: IFlight,
  candidates: ReturnType<typeof prepareCandidates>,
  missed: number,
): IAutoMovieResult<IAutoMovieErrorRange | null, IAutoMovieMotionError, null> {
  const warnings: IAutoMovieMotionError[] = [];
  let opening: number | null = null;
  let closing: number | null = null;
  const count: number = Math.ceil((flight.end - flight.start) / STEP);
  for (let i: number = 0; i <= count; ++i) {
    const t: number = Math.min(flight.end, flight.start + i * STEP);
    if (t === missed) continue;
    const sample: ReturnType<typeof candidates> = candidates(t);
    if (!sample.success) return withContactWarnings(sample, { warnings });
    warnings.push(...(sample.warnings ?? []));
    if (sample.value.some((hand: ICandidate): boolean => meets(hand.reading, t))) {
      if (opening === null) opening = t;
      closing = t;
    }
  }
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: opening === null
    ? null
    : { kind: "range", minimum: opening, maximum: closing, unit: "s" } };
}
