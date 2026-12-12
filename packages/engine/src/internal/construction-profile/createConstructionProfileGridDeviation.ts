import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** Measure a point's distance from its chord's midpoint, in world mm. */
export function createConstructionProfileGridDeviation(point: AutoMovieVector3Tuple, a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
  const value: number = Math.hypot(
    ...point.map((v: number, k: number): number => v - (a[k]! / 2 + b[k]! / 2)),
  );
  return value;
}
