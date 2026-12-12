import type { IAutoMovieGeometryError, IAutoMovieLoftChain, IAutoMovieResult } from "@automovie/interface";

import { humanApertureSpanNearest } from "./humanApertureSpanNearest";

/**
 * The phase at which a chain's section at a station passes nearest a
 * point: the copy of an owner's ring point in a neighbour's chart.
 *
 * @param s Its station, inside its range.
 * @param point The point, mm.
 * @param guess A phase near the answer.
 */
export function humanApertureSpanPhaseOf(
  chain: IAutoMovieLoftChain,
  s: number,
  point: readonly number[],
  guess: number,
): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
  return humanApertureSpanNearest(
    chain,
    s,
    (x: readonly number[]): number =>
      (x[0]! - point[0]!) ** 2 +
      (x[1]! - point[1]!) ** 2 +
      (x[2]! - point[2]!) ** 2,
    guess,
  );
}
