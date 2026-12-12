import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Report the specific input that falls outside the prepared wrap. */
export function unsupported(axis: string, value: unknown, reason: string, fix: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  });
}
