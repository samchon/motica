import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Round to treads while preserving the authored count in a refusal. */
export function admitStairCount(
  value: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const count: number = Math.round(value);
  if (count >= 1) return { success: true, value: count };
  return createHumanRangeRefusal(
    "count",
    value,
    { kind: "range", minimum: 1, maximum: null, whole: true, unit: "" },
    refuseHumanMotion,
  );
}
