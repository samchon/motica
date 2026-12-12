import { type IAutoMovieRootSearch } from "@automovie/interface";

import { bracketedRootSearch } from "./bracketedRootSearch";

/**
 * Find a root of a continuous function in a sign-changing bracket by Illinois
 * false position.
 *
 * Each step reads where the chord crosses zero and keeps the half that still
 * brackets the root. An end kept twice has its value halved, for order about
 * 1.44 on a smooth function. A chord that rounds onto an end gets one inward
 * probe of half the tolerance before bisection. `limit` counts reads after the
 * two ends.
 *
 * Returns the last read argument once the bracket is within `tolerance`, or an
 * end where the function is zero. Throws when the ends share a sign, the
 * tolerance is not positive or `limit` runs out.
 *
 * Dowell and Jarratt 1971.
 */
export function bracketedRoot(
  f: (x: number) => number,
  low: number,
  high: number,
  tolerance: number,
  limit: number = 64,
): number {
  const found: IAutoMovieRootSearch = bracketedRootSearch(
    f,
    low,
    high,
    tolerance,
    limit,
  );
  const value: IAutoMovieRootSearch["value"] = found.value;
  if (typeof value !== "number")
    throw new Error(
      value.type === "limit"
        ? "A bracketed root did not reach its requested width"
        : "A bracketed root lost its reading",
    );
  return value;
}
