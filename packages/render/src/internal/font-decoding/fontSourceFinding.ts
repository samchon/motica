import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Report a refused font at the authored source or graphics reference. */
export function fontSourceFinding(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", kind: "type", severity: "error", path, value, expected, reason, fix };
}
