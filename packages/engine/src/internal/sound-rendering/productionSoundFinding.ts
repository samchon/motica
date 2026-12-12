import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Describe an authored value that could not be included in a sound mix. */
export function productionSoundFinding(
  kind: IAutoMovieConstraintError["kind"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", severity: "error", kind, path, value, expected, reason, fix };
}
