import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Describe an authored timing, lift or foothold constraint. */
export function readStrideError(
  kind: IAutoMovieConstraintError["kind"],
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
): IAutoMovieConstraintError {
  return { domain: "constraint", kind, severity: "error", path: `$input.${path}`, value, expected, reason, fix };
}
