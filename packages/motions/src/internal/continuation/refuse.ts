import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * Report the exact unsupported branch premise to the host.
 */
export function refuse(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  filmTime?: number,
): IAutoMovieMotionError {
  return toHumanMotionError({ kind: "rule", axis, value, reason, fix }, filmTime);
}
