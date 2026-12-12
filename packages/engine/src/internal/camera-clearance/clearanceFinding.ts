import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Locate a refusal at the clock, clip, or obstacle that supplied it. */
export function clearanceFinding(
  kind: IAutoMovieConstraintError["kind"],
  path: string,
  value: unknown,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", kind, severity: "error", path, value, expected: reason, reason, fix };
}
