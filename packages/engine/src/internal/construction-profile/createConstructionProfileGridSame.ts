import type { AutoMovieVector3Tuple } from "@automovie/interface";

/**
 * Compare two readings of a queried source boundary.
 *
 * The tolerance is a binary64 evaluation budget, never a fit or certificate.
 */
export function createConstructionProfileGridSame(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): boolean {
  return !a.some(
    (v: number, k: number): boolean =>
      Math.abs(v - b[k]!) >
      32 * Number.EPSILON * Math.max(1, Math.abs(v), Math.abs(b[k]!)),
  );
}
