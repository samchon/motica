import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

/** Sample a fully fitted arm path on the action clock, reusing a supplied posture. */
export type HumanArmChainReader = (
  t: number,
  given?: IAutoMovieMotionHumanPosture,
) => IAutoMovieMotionHumanPosture;
