import type { IAutoMovieMotionHumanFoot } from "@automovie/interface";

/**
 * A foot at a second.
 */
export interface IClimbStairsFeetFoot {
  /**
   * Where it is.
   */
  placement: IAutoMovieMotionHumanFoot.IPlacement;

  /**
   * The index of the print it bears on; none while it swings.
   */
  print?: number;

  /** Proportion of the toe rocker during this foot's airborne transfer. */
  rocker?: number;
}
