import type { IAutoMovieConstraintError } from "@automovie/interface";

/** A support query cannot interpret a negative tolerance. */
export function supportToleranceFinding(path: string, value: number): IAutoMovieConstraintError {
  return {
    domain: "constraint",
    severity: "error",
    kind: "range",
    path,
    value,
    expected: "A non-negative tolerance in metres.",
    reason: `building support tolerance must be non-negative, but was ${String(value)}`,
    fix: "Supply a non-negative tolerance or use the default.",
  };
}
