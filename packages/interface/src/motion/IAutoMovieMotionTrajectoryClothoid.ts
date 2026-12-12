import type { IAutoMovieMotionTrajectory } from "./IAutoMovieMotionTrajectory";

/**
 * A clothoid (Euler spiral): curvature linear in distance, from the curvature
 * the previous leg ends at (0 for a first leg) to `curvature` at its end. It
 * eases a straight into a turn, a turn out to a straight, or one turn into
 * another, the transition curve of road and rail alignment. With `easement:
 * "bloss"` the curvature runs on Bloss's cubic between the same ends instead
 * (`Easement`).
 */
export interface IAutoMovieMotionTrajectoryClothoid
  extends IAutoMovieMotionTrajectory.ILegBase {
  /** The discriminator. */
  kind: "clothoid";

  /**
   * Its horizontal length, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  length: number;

  /**
   * The curvature at its end, one over metres, signed to the left of the way
   * the entity travels.
   */
  curvature: number;

  /** How the curvature runs along it; `clothoid`, linear, when absent. */
  easement?: IAutoMovieMotionTrajectory.Easement;
}
