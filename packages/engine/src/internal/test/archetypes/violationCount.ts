import type { IAutoMovieConstraintValidation } from "@automovie/interface";


/** Count failed validation violations; successful validation has zero violations. */
export function violationCount(v: IAutoMovieConstraintValidation): number {
  return v.success === true ? 0 : v.errors.length;
}
