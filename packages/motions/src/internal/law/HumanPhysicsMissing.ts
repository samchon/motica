import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/**
 * The refusal of a balance missing a field neither the caller nor the law
 * gives.
 */
export function HumanPhysicsMissing(field: string): IAutoMovieMotionError {
  return toHumanMotionError({
    kind: "parameter",
    axis: `balance.${field}`,
    value: undefined,
    feasible: null,
    reason: `the balance needs its ${field}, and the law recommends none`,
    fix: `give balance.${field}, or leave the balance out`,
  });
}
