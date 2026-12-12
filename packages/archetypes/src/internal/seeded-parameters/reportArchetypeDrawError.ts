import type { IAutoMovieArchetypeError } from "@automovie/interface";

/** Send an authored draw refusal to its enclosing construction, if any. */
export function reportArchetypeDrawError(
  errors: IAutoMovieArchetypeError[] | undefined,
  refusal: IAutoMovieArchetypeError,
): void {
  if (errors === undefined) throw refusal;
  errors.push(refusal);
}
