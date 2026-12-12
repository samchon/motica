import type { IAutoMovieConstraintError, IAutoMovieErrorLocation } from "@automovie/interface";

/** Report the authored mesh field, retaining its value and optional world point. */
export function navigationConstraintError(
  path: string,
  kind: IAutoMovieConstraintError["kind"],
  value: unknown,
  expected: string,
  fix: string,
  location?: IAutoMovieErrorLocation,
): IAutoMovieConstraintError {
  return {
    domain: "constraint",
    kind,
    severity: "error",
    path,
    value,
    expected,
    reason: `${path} does not meet the mesh requirement: ${expected}`,
    fix,
    ...(location === undefined ? {} : { location }),
  };
}
