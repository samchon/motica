import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The jump's refusal.
 */
export function refusal(
  axis: string,
  value: unknown,
  reason: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis,
    value,
    reason,
    fix: axis === "deploy"
      ? "place the deployment between the minimum opening height and the exit"
      : "order non-overlapping toggle pulls with positive hold times",
  });
}
