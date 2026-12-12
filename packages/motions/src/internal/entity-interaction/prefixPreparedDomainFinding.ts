import type { IAutoMovieConstraintError } from "@automovie/interface";

/** Locate an engine domain finding under the enclosing motion input. */
export function prefixPreparedDomainFinding(
  finding: IAutoMovieConstraintError,
): IAutoMovieConstraintError {
  const path: string = `$input.domain${finding.path.slice("$input".length)}`;
  return { ...finding, path, fix: finding.fix.replace(finding.path, path) };
}
