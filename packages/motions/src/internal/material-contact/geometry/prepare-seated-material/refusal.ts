import type { IHumanMotionFinding } from "../../../human-refusal-diagnostics/IHumanMotionFinding";

/**
 * Geometric refusal shared by the ordinary seated actions.
 */
export function refusal(
  axis: "seat" | "back",
  value: string | undefined,
  detail?: string,
): IHumanMotionFinding {
  return {
    kind: "reach",
    axis,
    value,
    reason:
      detail ??
      (axis === "seat"
        ? "both sides of the seated body need reachable material on the seat"
        : "the named backrest is outside the displayed upper back's reach"),
    fix:
      axis === "seat"
        ? "use a level seat under both sides of the body"
        : "move the backrest into reach or sit upright",
  };
}
