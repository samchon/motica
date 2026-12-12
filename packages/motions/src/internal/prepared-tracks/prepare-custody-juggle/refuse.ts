import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse an infeasible input before publishing the schedule. */
export function refuse(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
  filmTime: number,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  }, filmTime);
}
