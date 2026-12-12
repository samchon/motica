import type { IAutoMovieConstraintError } from "@automovie/interface";

/**
 * A refusal of a chain outside the oscillator's domain.
 */
export function refuse(
  path: string,
  value: unknown,
  expected: string,
  reason: string,
  fix: string,
  kind: IAutoMovieConstraintError["kind"] = "range",
): IAutoMovieConstraintError {
  return { domain: "constraint", kind, severity: "error", path, value, expected, reason, fix };
}
