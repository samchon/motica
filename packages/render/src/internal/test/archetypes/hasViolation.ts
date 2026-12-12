import {
  type AutoMovieViolationKind,
  type IAutoMovieConstraintError,
  type IAutoMovieConstraintValidation,
} from "@automovie/interface";

/** Match a violation kind and path fragment only on an unsuccessful validation. */
export function hasViolation(
  v: IAutoMovieConstraintValidation,
  kind: AutoMovieViolationKind,
  pathIncludes: string,
): boolean {
  return (
    v.success === false &&
    v.errors.some(
      (x: IAutoMovieConstraintError): boolean =>
        x.kind === kind && x.path.includes(pathIncludes),
    )
  );
}
