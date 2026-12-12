import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

import type { IClock } from "./IClock";

/**
 * One stage of the route: its clock, the root's heights at its two keys,
 * whether it lies at both, and its posture at a ratio.
 */
export interface IStage extends IClock {
  from: number;
  to: number;
  lying: boolean;
  placed: (ratio: number) => IAutoMovieMotionHumanPosture;
}
