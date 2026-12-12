import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The rope crossings' refusal.
 * Parameter axis: The refused parameter's path.
 * Parameter value: The refused value.
 * Parameter reason: Why it is refused.
 * Returns: The declined crossing and its finding.
 */
export function refusal(
  axis: string,
  value: unknown,
  reason: string,
  filmTime?: number,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "reach",
    axis,
    value,
    reason,
    fix: "stage a longer rope or a nearer landing",
  }, filmTime);
}
