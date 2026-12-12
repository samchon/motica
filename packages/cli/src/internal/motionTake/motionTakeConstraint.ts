import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Keep the compared source and authored value on a refused take operation. */
export function motionTakeConstraint(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", kind: "temporal", severity: "error", path, value, expected, reason, fix };
}
