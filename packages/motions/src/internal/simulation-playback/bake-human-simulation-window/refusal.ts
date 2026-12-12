import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** A refusal of a window's term. */
export function refusal(
  axis: string,
  value: unknown,
  reason: string,
): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "parameter",
    axis,
    value,
    feasible: null,
    reason,
    fix: "give a window inside the film over the performance's own performers",
  });
}
