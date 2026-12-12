import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** A parameter refusal of a hand sequence. */
export function sequenceRefusal(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  filmTime: number,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  }, filmTime);
}
