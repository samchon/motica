import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionError,
  IAutoMovieMotionPhasesCycleSpan,
  IAutoMovieResult,
} from "@automovie/interface";

import { PHASE_CYCLE_NEWTON } from "./PHASE_CYCLE_NEWTON";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A cycle span's seconds from a film second: until the cycle, having reached
 * `start` at or after that second, reaches `end`. The cycle's unwrapped turns
 * (completed cycles plus phase) are inverted by Newton steps on its period,
 * exact at once for a constant period.
 *
 * @param axis The span's axis, for a refusal.
 * @param spec The span.
 * @param read The cycle the span reads.
 * @returns The reader of the span's seconds from a film second.
 * A `participant` finding is returned when the cycle stops
 *   before reaching the span's end.
 */
export function prepareCycleSpanSeconds(
  axis: string,
  spec: IAutoMovieMotionPhasesCycleSpan,
  read: IAutoMovieMotionCycle,
): (start: number) => IAutoMovieResult<number, IAutoMovieMotionError, null> {
  // The cycles turned by a second: completed cycles plus the phase.
  function turns(t: number): number {
    return read.count(t) + read.phase(t);
  }
  return (start: number): IAutoMovieResult<number, IAutoMovieMotionError, null> => {
    const target: number = Math.ceil(turns(start) - spec.start - 1e-9) + spec.end;
    let t: number = start;
    for (let i: number = 0; i < PHASE_CYCLE_NEWTON; ++i) {
      const left: number = target - turns(t);
      if (Math.abs(left) <= 1e-12) break;
      t += left * read.period(t);
    }
    // A stopped cycle's period is infinite, so Newton steps past every second.
    if (t === Infinity)
      return refuseHumanMotion({
        kind: "participant",
        axis,
        value: spec,
        reason: `the cycle "${spec.cycle}" of "${spec.entity}" stops before reaching share ${spec.end}`,
        fix: "give the phase in seconds, or end it within the cycle's turning",
      }, start);
    return { success: true, value: t - start };
  };
}
