import type { IAutoMovieMotionHumanBilliards } from "@automovie/interface";

import { readPocketed } from "../readPocketed";

/**
 * Read the balls a baked shot drops into a pocket or a cup.
 *
 * Retains the balls that can be credited alongside findings from missing
 * spheres, mouths or cached tracks.
 */
export function pocketed(
  props: IAutoMovieMotionHumanBilliards.IReadPocketed,
): ReturnType<typeof readPocketed> {
  return readPocketed(props);
}
