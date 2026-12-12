import type { IAutoMovieMotionHumanFoot } from "@automovie/interface";

import type { IClimbStairsFeetFoot } from "../IClimbStairsFeetFoot";

/**
 * The swing between a foot's two placements, read at its ratio in [0, 1].
 */
export type IClimbStairsFeetSwing = (
  from: IAutoMovieMotionHumanFoot.IPlacement,
  to: IAutoMovieMotionHumanFoot.IPlacement,
) => IClimbStairsFeetSwing.IRead;

export namespace IClimbStairsFeetSwing {
  /** A prepared swing and the shares that begin and end transfer. */
  export interface IRead {
    (ratio: number): IClimbStairsFeetFoot;
    breaks: readonly number[];
  }
}
