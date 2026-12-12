import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { toHumanMotionError } from "../../../human-refusal-diagnostics/toHumanMotionError";

/**
 * Report a timeline that cannot be sampled as authored.
 */
export function refuse(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return { success: false, value: null, errors: [toHumanMotionError({
    kind: "parameter",
    axis,
    value,
    feasible: null,
    reason,
    fix,
  })] };
}
