import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The cover moves' affordance refusal of `value`, the parameter at path
 * `axis`, for `reason`.
 */
export function refuseCoverWall(
  axis: string,
  value: unknown,
  reason: string,
  filmTime: number,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason,
    fix: "stage the performer against a fixed wall, window or door within reach",
  }, filmTime);
}
