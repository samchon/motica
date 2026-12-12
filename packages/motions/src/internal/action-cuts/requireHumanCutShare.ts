import type { IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Require a numeric cut share from 0 to 1, allowing an authored event name. */
export function requireHumanCutShare(axis: string, value: number | string): IAutoMovieMotionError | undefined {
  if (typeof value === "number" && (value < 0 || value > 1))
    return toHumanMotionError({
      kind: "parameter",
      axis,
      value,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "" },
      reason: `a share of ${value} lies outside the action`,
      fix: "give a share from 0 to 1, or the name of an event",
    });
  return undefined;
}
