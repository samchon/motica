import type {
  AutoMovieViolationKind,
  IAutoMovieConstraintViolation,
  IAutoMovieConstraintValidation,
} from "@automovie/interface";


/** Match an advisory kind and path fragment in the validation. */
export function hasWarning(
  v: IAutoMovieConstraintValidation,
  kind: AutoMovieViolationKind,
  pathIncludes: string,
): boolean {
  return (v.warnings ?? []).some(
    (x: IAutoMovieConstraintViolation): boolean =>
      x.kind === kind && x.path.includes(pathIncludes),
  );
}
