import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanTrunk,
} from "@automovie/interface";

import type { prepareHumanTrunkWithinWrist } from "./prepareHumanTrunkWithinWrist";

/** A goal as a hinge keeps it within reach. */
export interface IHumanTrunkWithinHinge {
  lean: IAutoMovieMotionHumanTrunk.IWithinLean;

  /** The arm whose shoulder the hinge carries; none for a head point. */
  arm: AutoMovieHumanSide | null;

  /** The goal on a posture at a second. */
  wrist: ReturnType<typeof prepareHumanTrunkWithinWrist>;
}
