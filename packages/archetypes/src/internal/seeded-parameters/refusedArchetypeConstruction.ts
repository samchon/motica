import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

/** Publish actionable construction findings without carrying exception state. */
export function refusedArchetypeConstruction(
  errors: readonly IAutoMovieArchetypeError[],
  pathOf: (axis: string) => string = (axis) => axis,
): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
  return {
    success: false,
    value: null,
    errors: errors.map(({
      archetype, axis, domain, expected, feasible, fix, kind, path, reason, severity, value, location, source,
    }) => ({
      archetype, axis, domain, expected, feasible, fix, kind,
      path: `$input.${pathOf(path)}`, reason, severity, value,
      ...(location === undefined ? {} : { location }),
      ...(source === undefined ? {} : { source }),
    })),
  };
}
