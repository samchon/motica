import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Explain a digit clearance refusal at its verified key or span. */
export function certifyHumanHandSequenceBlocked(
  value: number,
  reason: string,
  filmTime?: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "reach",
    axis: "keys",
    value,
    reason,
    fix: "change the digit angles or add a clear intermediate key",
  }, filmTime);
}
