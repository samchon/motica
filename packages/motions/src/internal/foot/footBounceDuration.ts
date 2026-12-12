import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Measure the seconds for a positive whole `count` at `rate` beats per second. */
export function footBounceDuration(count: number, rate: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const beats: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
  });
  if (!beats.success) return beats;
  // Even the longest representable action must have room for every beat.
  if (rate * Number.MAX_VALUE < beats.value)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "rate",
      value: rate,
      reason: "the bounce rate must yield a finite positive duration",
      fix: "give a positive number of beats per second",
    });
  return { success: true, value: beats.value / rate };
}
