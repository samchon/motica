import type { IAutoMovieConstraintError } from "@automovie/interface";

/**
 * One authored value outside the suspension's oscillator domain.
 */
export function refuse(field: string, value: number, expected: string, reason: string): IAutoMovieConstraintError {
  return {
    domain: "constraint", kind: "range", severity: "error",
    path: `$input.${field}`, value, expected, reason, fix: `give ${field} ${expected}`,
  };
}
