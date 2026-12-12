import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/** Report how far a heel can be placed past the near landing edge. */
export function badHumanFrameBeyondClearance(
  clearance: number,
  maximum: number | null,
): IHumanMotionAbortProps {
  return {
    kind: "reach",
    axis: "clearance",
    value: clearance,
    feasible: maximum !== null && maximum < 0
      ? null
      : { kind: "range", minimum: 0, maximum, unit: "m" },
    reason: maximum === null
      ? "the heel must land at or beyond the obstacle's far edge"
      : `the landing leaves ${maximum} m for clearance after reserving one foot length`,
    fix: maximum !== null && maximum < 0
      ? "stage a deeper landing deck"
      : "choose a clearance within the available landing room",
  };
}
