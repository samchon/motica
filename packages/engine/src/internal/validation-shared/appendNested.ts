import type {
  IAutoMovieConstraintError,
  IAutoMovieResult,
  IAutoMovieViolationAppendItemsSink,
} from "@automovie/interface";

/** Append a nested result's errors and warnings under the caller's paths. */
export function appendNested(
  collector: IAutoMovieViolationAppendItemsSink,
  validation: IAutoMovieResult<unknown, IAutoMovieConstraintError>,
  reroot: (path: string) => string,
): void {
  function append(finding: IAutoMovieConstraintError): void {
    const path: string = reroot(finding.path);
    collector.items.push(
      path === finding.path
        ? finding
        : {
            ...finding,
            path,
            reason: finding.reason.replaceAll(finding.path, (): string => path),
            fix: finding.fix.replaceAll(finding.path, (): string => path),
          },
    );
  }

  if (!validation.success)
    for (const error of validation.errors) append(error);
  for (const warning of validation.warnings ?? []) append(warning);
}
