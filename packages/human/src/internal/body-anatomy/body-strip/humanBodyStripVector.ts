import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** Read the three world components preserved by arclength jet adoption. */
export function humanBodyStripVector(v: readonly number[]): AutoMovieVector3Tuple {
  return [v[0]!, v[1]!, v[2]!];
}
