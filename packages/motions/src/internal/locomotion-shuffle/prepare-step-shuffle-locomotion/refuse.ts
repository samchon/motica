import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Name the option that prevents a lateral shuffle. */
export function refuse(axis: string, value: unknown, fix: string): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "parameter",
    axis,
    value,
    reason: `the lateral shuffle cannot use ${axis} as given`,
    fix,
  });
}
