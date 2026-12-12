import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";

/**
 * Read the channels a walk lets an overlay take: the head, the hands and the
 * arms it would swing. A law that walks as its own act declares these as
 * its `yields`. No refusal.
 */
export function stepYields(): IAutoMovieMotionHumanActionLaw["yields"] {
  return GAIT_YIELDS;
}
