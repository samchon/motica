import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Locate a lattice field whose coordinates or samples cannot be represented. */
export function worldHeightfieldFinding(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", kind: "range", severity: "error", path, value, expected, reason, fix };
}
