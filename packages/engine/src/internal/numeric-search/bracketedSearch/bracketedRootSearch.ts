import type { IAutoMovieRootSearch } from "@automovie/interface";

import { foldRootSearch } from "./foldRootSearch";

/**
 * Run the search of `bracketedRoot` on a function that may have no reading.
 *
 * Readings take identical steps. A null reading ends the search with an
 * `evaluation` refusal at that argument. Exhausting `limit` gives a `limit`
 * refusal with the last argument and the remaining bracket. Throws when the
 * read ends share a sign or the tolerance is not positive.
 */
export function bracketedRootSearch(
  f: (x: number) => number | null,
  low: number,
  high: number,
  tolerance: number,
  limit: number = 64,
): IAutoMovieRootSearch.ILimitedResult {
  return foldRootSearch<null>(
    (x: number): readonly [number | null, null] => [f(x), null],
    null,
    low,
    high,
    tolerance,
    limit,
  ).search;
}
