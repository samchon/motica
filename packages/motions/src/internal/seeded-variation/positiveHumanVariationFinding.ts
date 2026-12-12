import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Describe the duration when the movement cannot admit it. */
export function positiveHumanVariationFinding(axis: string, value: number): IHumanMotionAbortProps | null {
  return value <= 0
    ? {
      kind: "parameter",
      axis,
      value,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `a movement of ${value} s`,
      fix: "give the movement a positive duration in seconds",
    }
    : null;
}
