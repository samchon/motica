import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ILaterFloor } from "./ILaterFloor";

/**
 * The not-yet-available floor holding a plan point that opens first, ties
 * broken by surface id, or null when none holds it.
 */
export function earliest(
  later: readonly ILaterFloor[],
  point: IAutoMovieVector3,
): ILaterFloor | null {
  let best: ILaterFloor | null = null;
  for (const candidate of later)
    if (
      (best === null || candidate.availableFrom < best.availableFrom) &&
      candidate.holds(point)
    )
      best = candidate;
  return best;
}
