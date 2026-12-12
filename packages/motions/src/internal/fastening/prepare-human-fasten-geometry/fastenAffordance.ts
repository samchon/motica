import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** A missing or physically incompatible working site. */
export function fastenAffordance(axis: string, value: unknown, reason: string, fix: string, filmTime?: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason,
    fix,
  }, filmTime);
}
