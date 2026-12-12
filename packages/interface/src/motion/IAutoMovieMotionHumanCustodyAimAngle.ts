import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";

/**
 * A target the prop reaches when released at an angle above the horizontal (a
 * shot given by its release angle); the release speed follows.
 */
export interface IAutoMovieMotionHumanCustodyAimAngle {
  /** The variant. */
  type: "angle";
  /** The target, read at the release second. */
  target: IAutoMovieMotionFrameTarget;
  /**
   * The release angle above the horizontal, degrees, in (-90, 90).
   *
   * @exclusiveMinimum -90
   * @exclusiveMaximum 90
   */
  elevation: number;
  /**
   * How far the arrival may miss the target, metres (a hoop's clearance); the
   * defaults' `contact.touch` when absent. The arrival scatters within it by
   * the shooter's skill.
   */
  tolerance?: number;
}
