import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a trouser passage the staged foot, waistband or cuff cannot admit. */
export function refuse(
  kind: "parameter" | "base" | "affordance" | "reach",
  axis: string,
  value: unknown,
  reason: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind,
    axis,
    value,
    reason,
    fix: "stage a reachable seated foot and hold a clear waistband and cuff in sequence",
  });
}
