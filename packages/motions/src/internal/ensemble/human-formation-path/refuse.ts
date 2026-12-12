import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a formation path parameter. */
export function refuse(
  axis: string,
  value: unknown,
  reason: string,
  fix: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "parameter",
    axis,
    value,
    reason,
    fix,
  });
}
