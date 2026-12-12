import type { IAutoMovieMotionError, IAutoMovieVector3 } from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Refuse a glove whose stalls do not admit the displayed digits. */
export function refuse(
  value: string | number,
  reason: string,
  time?: number,
  point?: IAutoMovieVector3,
): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "affordance",
    axis: "opening",
    value,
    reason,
    fix: "stage five unobstructed stalls on the displayed digits' passage",
  }, time, point);
}
