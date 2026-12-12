import type { IAutoMovieMotionTrajectory } from "./IAutoMovieMotionTrajectory";

/** A straight leg. */
export interface IAutoMovieMotionTrajectoryStraight
  extends IAutoMovieMotionTrajectory.ILegBase {
  /** The discriminator. */
  kind: "straight";

  /**
   * Its horizontal length, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;
}
