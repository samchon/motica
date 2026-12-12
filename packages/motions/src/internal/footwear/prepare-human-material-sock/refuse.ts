import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse a sock passage the staged cloth or cues do not admit. */
export function refuse(axis: string, value: string | number, reason: string, film?: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason,
    fix: "stage a clear sock chamber with a separately held cuff",
  }, film);
}
