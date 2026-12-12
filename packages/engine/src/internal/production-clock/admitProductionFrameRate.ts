import type {
  IAutoMovieConstraintError,
  IAutoMovieProductionFrameRate,
  IAutoMovieResult,
} from "@automovie/interface";

import { greatestCommonDivisor } from "./greatestCommonDivisor";

/** Reduce the admitted whole or rational frame rate to its exact ratio. */
export function admitProductionFrameRate(
  input: number | IAutoMovieProductionFrameRate,
  path: string,
): IAutoMovieResult<IAutoMovieProductionFrameRate, IAutoMovieConstraintError, null> {
  if (typeof input === "number")
    return Number.isSafeInteger(input) && input > 0
      ? { success: true, value: { numerator: input, denominator: 1 } }
      : {
          success: false,
          value: null,
          errors: [{
            domain: "constraint", kind: "range", severity: "error", path, value: input,
            expected: "A positive whole frame rate",
            reason: `A scalar production frame rate must be a positive integer, but was ${input}. Supply an exact numerator and denominator for a fractional rate.`,
            fix: "Use the positive integer rate, or supply the exact ratio.",
          }],
        };
  const errors: IAutoMovieConstraintError[] = [];
  for (const field of ["numerator", "denominator"] as const)
    if (!Number.isSafeInteger(input[field]) || input[field] <= 0)
      errors.push({
        domain: "constraint", kind: "range", severity: "error",
        path: `${path}.${field}`, value: input[field],
        expected: "A positive integer rate term",
        reason: `Production frame rate ${input.numerator}/${input.denominator} must use positive integer terms.`,
        fix: "Use positive integers for both terms of the frame rate.",
      });
  if (errors.length !== 0) return { success: false, value: null, errors };
  const divisor: number = greatestCommonDivisor(input.numerator, input.denominator);
  return {
    success: true,
    value: { numerator: input.numerator / divisor, denominator: input.denominator / divisor },
  };
}
