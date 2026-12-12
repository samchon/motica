import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A tether refusal.
 */
export function refuseHumanTether(
  axis: string,
  value: string | number,
  reason: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix: "declare the line between existing props' points with line out",
  });
}
