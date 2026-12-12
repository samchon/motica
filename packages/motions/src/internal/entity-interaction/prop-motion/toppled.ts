import type { IAutoMovieMotionHumanBowling } from "@automovie/interface";

import { readToppled } from "../readToppled";

/**
 * Read the pins a baked delivery leaves down: the bowling score of one ball.
 *
 * Reports pins whose hull base or cached track could not be read.
 */
export function toppled(
  props: IAutoMovieMotionHumanBowling.IReadPinfall,
): ReturnType<typeof readToppled> {
  return readToppled(props);
}
