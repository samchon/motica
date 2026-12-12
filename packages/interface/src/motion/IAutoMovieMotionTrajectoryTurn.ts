import type { IAutoMovieMotionTrajectory } from "./IAutoMovieMotionTrajectory";

/** A circular turn. */
export interface IAutoMovieMotionTrajectoryTurn
  extends IAutoMovieMotionTrajectory.ILegBase {
  /** The discriminator. */
  kind: "turn";

  /**
   * The radius of the path seen from above, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /** The change of the heading, degrees, nonzero: positive to the left. */
  angle: number;
}
