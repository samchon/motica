import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** Water the body wades through. */
export interface IAutoMovieMotionHumanStepMediumWater {
  /** The variant's tag. */
  type: "water";

  /**
   * Depth above the floor, metres, from 0 to the shoulders' height.
   *
   * @minimum 0
   */
  depth: number;

  /** The current, world metres per second; still when absent. */
  current?: IAutoMovieVector3;
}
