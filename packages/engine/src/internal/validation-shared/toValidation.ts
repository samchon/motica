import type {
  IAutoMovieConstraintError,
  IAutoMovieConstraintViolation,
  IAutoMovieResult,
} from "@automovie/interface";

import { foldConstraintFindings } from "./foldConstraintFindings";

/** Partition findings and realize an admitted value only on success. */
export function toValidation<T>(
  violations: readonly IAutoMovieConstraintViolation[],
  realize: () => T,
): IAutoMovieResult.ISuccess<T, IAutoMovieConstraintError> | IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
  const { errors, ...advice }: ReturnType<typeof foldConstraintFindings> =
    foldConstraintFindings(violations);
  return errors.length === 0
    ? { success: true, value: realize(), ...advice }
    : { success: false, value: null, errors, ...advice };
}
