import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * A parameter error with the balance term the author needs to correct.
 */
export function HumanPhysicsInvalid(
  field: string,
  value: unknown,
  fix: string,
): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "parameter",
    axis: `balance.${field}`,
    value,
    feasible: null,
    reason: `the balance cannot use this ${field}`,
    fix,
  });
}
